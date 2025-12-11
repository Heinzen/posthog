use crate::api::errors::FlagError;
use crate::cohorts::cohort_models::Cohort;
use crate::metrics::consts::{
    COHORT_CACHE_ENTRIES_GAUGE, COHORT_CACHE_HIT_COUNTER, COHORT_CACHE_MISS_COUNTER,
    COHORT_CACHE_SIZE_BYTES_GAUGE, DB_COHORT_ERRORS_COUNTER, DB_COHORT_READS_COUNTER,
};
use common_database::PostgresReader;
use common_types::TeamId;
use moka::future::Cache;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::Mutex;

/// CohortCacheManager manages the in-memory cache of cohorts using `moka` for caching.
///
/// Features:
/// - **TTL**: Each cache entry expires after 5 minutes.
/// - **Memory-based eviction**: The cache estimates memory usage per entry and evicts
///   least recently used entries when the total estimated memory exceeds the configured limit.
///   This prevents unbounded memory growth from large cohort filter definitions.
///
/// ```text
/// CohortCacheManager {
///     reader: PostgresReader,
///     cache: Cache<TeamId, Vec<Cohort>> {
///         // Example:
///         2: [
///             Cohort { id: 1, name: "Power Users", filters: {...} },
///             Cohort { id: 2, name: "Churned", filters: {...} }
///         ],
///         5: [
///             Cohort { id: 3, name: "Beta Users", filters: {...} }
///         ]
///     },
///     fetch_lock: Mutex<()> // Manager-wide lock
/// }
/// ```
///
#[derive(Clone)]
pub struct CohortCacheManager {
    reader: PostgresReader,
    cache: Cache<TeamId, Vec<Cohort>>,
    fetch_lock: Arc<Mutex<()>>,
}

impl CohortCacheManager {
    /// Default cache capacity: 256 MB
    const DEFAULT_CAPACITY_BYTES: u64 = 268_435_456;

    pub fn new(
        reader: PostgresReader,
        capacity_bytes: Option<u64>,
        ttl_seconds: Option<u64>,
    ) -> Self {
        // Use memory-based weighing: estimate the actual memory footprint of each entry.
        // This prevents unbounded memory growth from teams with large cohort filter definitions.
        // We use saturating arithmetic to handle edge cases where sizes exceed u32::MAX.
        let weigher = |_: &TeamId, cohorts: &Vec<Cohort>| -> u32 {
            cohorts.iter().fold(0u32, |acc, c| {
                let size = u32::try_from(c.estimated_size_bytes()).unwrap_or(u32::MAX);
                acc.saturating_add(size)
            })
        };

        let cache = Cache::builder()
            .time_to_live(Duration::from_secs(ttl_seconds.unwrap_or(300))) // Default to 5 minutes
            .weigher(weigher)
            .max_capacity(capacity_bytes.unwrap_or(Self::DEFAULT_CAPACITY_BYTES))
            .build();

        Self {
            reader,
            cache,
            fetch_lock: Arc::new(Mutex::new(())),
        }
    }

    /// Retrieves cohorts for a given team.
    ///
    /// If the cohorts are not present in the cache or have expired, it fetches them from the database,
    /// caches the result upon successful retrieval, and then returns it.
    pub async fn get_cohorts(&self, team_id: TeamId) -> Result<Vec<Cohort>, FlagError> {
        // First check cache before acquiring lock
        if let Some(cached_cohorts) = self.cache.get(&team_id).await {
            common_metrics::inc(COHORT_CACHE_HIT_COUNTER, &[], 1);
            return Ok(cached_cohorts.clone());
        }

        // Acquire the lock before fetching
        let _lock = self.fetch_lock.lock().await;

        // Double-check the cache after acquiring lock
        if let Some(cached_cohorts) = self.cache.get(&team_id).await {
            common_metrics::inc(COHORT_CACHE_HIT_COUNTER, &[], 1);
            return Ok(cached_cohorts.clone());
        }

        // If we get here, we have a cache miss
        common_metrics::inc(COHORT_CACHE_MISS_COUNTER, &[], 1);

        // Attempt to fetch from DB
        match Cohort::list_from_pg(self.reader.clone(), team_id).await {
            Ok(fetched_cohorts) => {
                common_metrics::inc(DB_COHORT_READS_COUNTER, &[], 1);
                self.cache.insert(team_id, fetched_cohorts.clone()).await;

                // Report cache metrics for observability
                self.report_cache_metrics().await;

                Ok(fetched_cohorts)
            }
            Err(e) => {
                common_metrics::inc(DB_COHORT_ERRORS_COUNTER, &[], 1);
                Err(e)
            }
        }
    }

    /// Reports cache size metrics for observability.
    ///
    /// This is called after cache insertions to track memory usage over time.
    async fn report_cache_metrics(&self) {
        // Run pending maintenance tasks to get accurate counts
        self.cache.run_pending_tasks().await;

        // Report the weighted size (estimated bytes) and entry count
        common_metrics::gauge(
            COHORT_CACHE_SIZE_BYTES_GAUGE,
            &[],
            self.cache.weighted_size() as f64,
        );
        common_metrics::gauge(
            COHORT_CACHE_ENTRIES_GAUGE,
            &[],
            self.cache.entry_count() as f64,
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::utils::test_utils::TestContext;
    use tokio::time::{sleep, Duration};

    /// Tests that cache entries expire after the specified TTL.
    #[tokio::test]
    async fn test_cache_expiry() -> Result<(), anyhow::Error> {
        let context = TestContext::new(None).await;
        let team = context.insert_new_team(None).await?;

        let filters = serde_json::json!({"properties": {"type": "OR", "values": [{"type": "OR", "values": [{"key": "$active", "type": "person", "value": [true], "negation": false, "operator": "exact"}]}]}});
        let _cohort = context.insert_cohort(team.id, None, filters, false).await?;

        // Initialize CohortCacheManager with a short TTL for testing.
        // Use 10KB capacity - plenty of room for test cohorts.
        let cohort_cache = CohortCacheManager::new(
            context.non_persons_reader.clone(),
            Some(10 * 1024), // 10 KB
            Some(1),         // 1-second TTL
        );

        let cohorts = cohort_cache.get_cohorts(team.id).await?;
        assert_eq!(cohorts.len(), 1);
        assert_eq!(cohorts[0].team_id, team.id);

        let cached_cohorts = cohort_cache.cache.get(&team.id).await;
        assert!(cached_cohorts.is_some());

        // Wait for TTL to expire
        sleep(Duration::from_secs(2)).await;

        // Attempt to retrieve from cache again
        let cached_cohorts = cohort_cache.cache.get(&team.id).await;
        assert!(cached_cohorts.is_none(), "Cache entry should have expired");

        Ok(())
    }

    /// Tests that the cache correctly evicts least recently used entries when memory limit is exceeded.
    #[tokio::test]
    async fn test_cache_memory_based_eviction() -> Result<(), anyhow::Error> {
        let context = TestContext::new(None).await;

        // Create a cohort with a known filter size to estimate memory usage
        let filters = serde_json::json!({"properties": {"type": "OR", "values": [{"type": "OR", "values": [{"key": "$active", "type": "person", "value": [true], "negation": false, "operator": "exact"}]}]}});

        // First, insert one cohort to measure its approximate size
        let test_team = context.insert_new_team(None).await?;
        context
            .insert_cohort(test_team.id, None, filters.clone(), false)
            .await?;

        // Create a cache with very large capacity to measure cohort size
        let measure_cache =
            CohortCacheManager::new(context.non_persons_reader.clone(), Some(1024 * 1024), None);
        measure_cache.get_cohorts(test_team.id).await?;
        measure_cache.cache.run_pending_tasks().await;
        let single_cohort_size = measure_cache.cache.weighted_size();

        // Set capacity to hold exactly 3 cohorts (with small buffer for rounding)
        let max_capacity_bytes = single_cohort_size * 3 + 100;

        let cohort_cache = CohortCacheManager::new(
            context.non_persons_reader.clone(),
            Some(max_capacity_bytes),
            None,
        );

        let mut inserted_project_ids = Vec::new();

        // Insert 3 teams with cohorts - should fit within capacity
        for _ in 0..3 {
            let team = context.insert_new_team(None).await?;
            let project_id = team.id;
            inserted_project_ids.push(project_id);
            context
                .insert_cohort(team.id, None, filters.clone(), false)
                .await?;
            cohort_cache.get_cohorts(project_id).await?;
        }

        cohort_cache.cache.run_pending_tasks().await;
        let cache_entry_count = cohort_cache.cache.entry_count();
        assert_eq!(
            cache_entry_count, 3,
            "Cache should hold 3 entries within capacity"
        );

        // Insert a 4th team - should trigger eviction of LRU entry
        let new_team = context.insert_new_team(None).await?;
        let new_project_id = new_team.id;
        context
            .insert_cohort(new_team.id, None, filters, false)
            .await?;
        cohort_cache.get_cohorts(new_project_id).await?;

        cohort_cache.cache.run_pending_tasks().await;
        let cache_entry_count_after = cohort_cache.cache.entry_count();
        assert_eq!(
            cache_entry_count_after, 3,
            "Cache should still hold 3 entries after eviction"
        );

        // Verify LRU entry was evicted (first inserted)
        let evicted_project_id = &inserted_project_ids[0];
        let cached_cohorts = cohort_cache.cache.get(evicted_project_id).await;
        assert!(
            cached_cohorts.is_none(),
            "Least recently used cache entry should have been evicted"
        );

        // Verify new entry is present
        let cached_new_team = cohort_cache.cache.get(&new_project_id).await;
        assert!(
            cached_new_team.is_some(),
            "Newly added cache entry should be present"
        );

        Ok(())
    }

    /// Tests that the weighted_size reflects actual memory usage, not just entry count.
    #[tokio::test]
    async fn test_cache_weighted_size_reflects_memory() -> Result<(), anyhow::Error> {
        let context = TestContext::new(None).await;

        // Create two cohorts with different filter sizes
        let small_filters = serde_json::json!({"properties": {"type": "AND", "values": []}});
        let large_filters = serde_json::json!({
            "properties": {
                "type": "OR",
                "values": [
                    {"type": "OR", "values": [
                        {"key": "property_1", "type": "person", "value": ["value1", "value2", "value3"], "negation": false, "operator": "exact"},
                        {"key": "property_2", "type": "person", "value": ["value4", "value5", "value6"], "negation": false, "operator": "exact"},
                        {"key": "property_3", "type": "person", "value": ["value7", "value8", "value9"], "negation": false, "operator": "exact"}
                    ]},
                    {"type": "OR", "values": [
                        {"key": "property_4", "type": "person", "value": ["value10", "value11", "value12"], "negation": false, "operator": "exact"}
                    ]}
                ]
            }
        });

        let cohort_cache =
            CohortCacheManager::new(context.non_persons_reader.clone(), Some(1024 * 1024), None);

        // Insert team with small filters
        let small_team = context.insert_new_team(None).await?;
        context
            .insert_cohort(small_team.id, None, small_filters, false)
            .await?;
        cohort_cache.get_cohorts(small_team.id).await?;
        cohort_cache.cache.run_pending_tasks().await;
        let size_after_small = cohort_cache.cache.weighted_size();

        // Insert team with large filters
        let large_team = context.insert_new_team(None).await?;
        context
            .insert_cohort(large_team.id, None, large_filters, false)
            .await?;
        cohort_cache.get_cohorts(large_team.id).await?;
        cohort_cache.cache.run_pending_tasks().await;
        let size_after_large = cohort_cache.cache.weighted_size();

        // The large filter entry should contribute more to weighted_size
        let large_entry_contribution = size_after_large - size_after_small;
        assert!(
            large_entry_contribution > size_after_small,
            "Large filter entry ({large_entry_contribution} bytes) should be larger than small filter entry ({size_after_small} bytes)"
        );

        Ok(())
    }

    #[tokio::test]
    async fn test_get_cohorts() -> Result<(), anyhow::Error> {
        let context = TestContext::new(None).await;
        let team = context.insert_new_team(None).await?;
        let project_id = team.id;
        let team_id = team.id;

        let filters = serde_json::json!({"properties": {"type": "OR", "values": [{"type": "OR", "values": [{"key": "$active", "type": "person", "value": [true], "negation": false, "operator": "exact"}]}]}});
        let _cohort = context.insert_cohort(team_id, None, filters, false).await?;
        let cohort_cache = CohortCacheManager::new(context.non_persons_reader.clone(), None, None);

        let cached_cohorts = cohort_cache.cache.get(&project_id).await;
        assert!(cached_cohorts.is_none(), "Cache should initially be empty");

        let cohorts = cohort_cache.get_cohorts(project_id).await?;
        assert_eq!(cohorts.len(), 1);
        assert_eq!(cohorts[0].team_id, team_id);

        let cached_cohorts = cohort_cache.cache.get(&project_id).await.unwrap();
        assert_eq!(cached_cohorts.len(), 1);
        assert_eq!(cached_cohorts[0].team_id, team_id);

        Ok(())
    }

    /// Tests that cohorts with empty filters are correctly sized and cached.
    #[tokio::test]
    async fn test_cache_empty_cohort_filters() -> Result<(), anyhow::Error> {
        let context = TestContext::new(None).await;
        let team = context.insert_new_team(None).await?;

        // Create cohort with minimal/empty filters
        let empty_filters = serde_json::json!({});
        context
            .insert_cohort(team.id, None, empty_filters, false)
            .await?;

        let cohort_cache =
            CohortCacheManager::new(context.non_persons_reader.clone(), Some(1024 * 1024), None);

        let cohorts = cohort_cache.get_cohorts(team.id).await?;
        assert_eq!(cohorts.len(), 1);

        cohort_cache.cache.run_pending_tasks().await;
        let weighted_size = cohort_cache.cache.weighted_size();

        // Empty cohorts should still have non-zero size (base struct overhead)
        assert!(
            weighted_size > 0,
            "Empty cohort should have non-zero weighted size"
        );

        // Size should be at least the base Cohort struct size
        assert!(
            weighted_size >= std::mem::size_of::<Cohort>() as u64,
            "Weighted size should be at least the base struct size"
        );

        Ok(())
    }

    /// Tests cache behavior when capacity is set to zero.
    /// With zero capacity, entries may still be inserted momentarily but evicted immediately.
    #[tokio::test]
    async fn test_cache_zero_capacity() -> Result<(), anyhow::Error> {
        let context = TestContext::new(None).await;
        let team = context.insert_new_team(None).await?;

        let filters = serde_json::json!({"key": "value"});
        context.insert_cohort(team.id, None, filters, false).await?;

        // Create cache with zero capacity
        let cohort_cache = CohortCacheManager::new(
            context.non_persons_reader.clone(),
            Some(0), // Zero capacity
            None,
        );

        // Should still successfully fetch from database
        let cohorts = cohort_cache.get_cohorts(team.id).await?;
        assert_eq!(cohorts.len(), 1, "Should still fetch cohorts from DB");

        // After maintenance runs, cache should be empty or near-empty due to zero capacity
        cohort_cache.cache.run_pending_tasks().await;

        // With zero capacity, Moka will evict entries immediately
        // The entry might exist briefly but should be evicted
        let entry_count = cohort_cache.cache.entry_count();
        assert!(
            entry_count <= 1,
            "With zero capacity, cache should have at most 1 entry (may be pending eviction)"
        );

        Ok(())
    }

    /// Tests that re-accessing an entry updates its LRU position and prevents eviction.
    #[tokio::test]
    async fn test_cache_lru_reaccess_prevents_eviction() -> Result<(), anyhow::Error> {
        let context = TestContext::new(None).await;

        let filters = serde_json::json!({"key": "value"});

        // Measure single cohort size
        let measure_team = context.insert_new_team(None).await?;
        context
            .insert_cohort(measure_team.id, None, filters.clone(), false)
            .await?;
        let measure_cache =
            CohortCacheManager::new(context.non_persons_reader.clone(), Some(1024 * 1024), None);
        measure_cache.get_cohorts(measure_team.id).await?;
        measure_cache.cache.run_pending_tasks().await;
        let single_size = measure_cache.cache.weighted_size();

        // Create cache that holds exactly 3 entries
        let capacity = single_size * 3 + 100;
        let cohort_cache =
            CohortCacheManager::new(context.non_persons_reader.clone(), Some(capacity), None);

        // Insert 3 teams
        let mut team_ids = Vec::new();
        for _ in 0..3 {
            let team = context.insert_new_team(None).await?;
            context
                .insert_cohort(team.id, None, filters.clone(), false)
                .await?;
            cohort_cache.get_cohorts(team.id).await?;
            team_ids.push(team.id);
        }

        // Re-access the first team to make it "recently used"
        cohort_cache.get_cohorts(team_ids[0]).await?;

        // Insert a 4th team - should evict team_ids[1] (second inserted, not re-accessed)
        let new_team = context.insert_new_team(None).await?;
        context
            .insert_cohort(new_team.id, None, filters, false)
            .await?;
        cohort_cache.get_cohorts(new_team.id).await?;

        cohort_cache.cache.run_pending_tasks().await;

        // First team should still be present (was re-accessed)
        assert!(
            cohort_cache.cache.get(&team_ids[0]).await.is_some(),
            "Re-accessed entry should not be evicted"
        );

        // New team should be present
        assert!(
            cohort_cache.cache.get(&new_team.id).await.is_some(),
            "New entry should be present"
        );

        Ok(())
    }
}
