use std::collections::{BTreeMap, HashSet};

use chrono::NaiveDate;

use crate::model::{DailyActivity, LearningActivitySummary};

const DATE_FORMAT: &str = "%Y-%m-%d";

pub(crate) fn parse_local_date(raw: &str) -> Option<NaiveDate> {
    let date = NaiveDate::parse_from_str(raw, DATE_FORMAT).ok()?;
    (date.format(DATE_FORMAT).to_string() == raw).then_some(date)
}

pub(crate) fn is_valid_days(days: &[DailyActivity]) -> bool {
    let mut seen = HashSet::with_capacity(days.len());
    for entry in days {
        if entry.completed_count == 0 {
            return false;
        }
        let Some(date) = parse_local_date(&entry.date) else {
            return false;
        };
        if !seen.insert(date) {
            return false;
        }
    }
    true
}

pub(crate) fn increment_day(days: &[DailyActivity], date: NaiveDate) -> Vec<DailyActivity> {
    let mut counts: BTreeMap<NaiveDate, u32> = BTreeMap::new();
    for entry in days {
        if entry.completed_count > 0
            && let Some(parsed) = parse_local_date(&entry.date)
        {
            let count = counts.entry(parsed).or_insert(0);
            *count = count.saturating_add(entry.completed_count);
        }
    }
    let today_count = counts.entry(date).or_insert(0);
    *today_count = today_count.saturating_add(1);
    counts
        .into_iter()
        .map(|(day, completed_count)| DailyActivity {
            date: day.format(DATE_FORMAT).to_string(),
            completed_count,
        })
        .collect()
}

pub(crate) fn summarize(days: &[DailyActivity], today: NaiveDate) -> LearningActivitySummary {
    let mut counts: BTreeMap<NaiveDate, u32> = BTreeMap::new();
    for entry in days {
        if entry.completed_count > 0
            && let Some(parsed) = parse_local_date(&entry.date)
        {
            let count = counts.entry(parsed).or_insert(0);
            *count = count.saturating_add(entry.completed_count);
        }
    }

    let mut total_completed: u32 = 0;
    let normalized_days: Vec<DailyActivity> = counts
        .iter()
        .map(|(day, count)| {
            total_completed = total_completed.saturating_add(*count);
            DailyActivity {
                date: day.format(DATE_FORMAT).to_string(),
                completed_count: *count,
            }
        })
        .collect();

    let anchor = if counts.contains_key(&today) {
        Some(today)
    } else {
        today
            .pred_opt()
            .filter(|yesterday| counts.contains_key(yesterday))
    };

    let mut current_streak_days: u32 = 0;
    let mut cursor = anchor;
    while let Some(day) = cursor {
        if counts.contains_key(&day) {
            current_streak_days = current_streak_days.saturating_add(1);
            cursor = day.pred_opt();
        } else {
            break;
        }
    }

    LearningActivitySummary {
        days: normalized_days,
        current_streak_days,
        total_completed,
    }
}

#[cfg(test)]
mod tests {
    use chrono::NaiveDate;

    use super::*;

    #[test]
    fn streak_handles_leap_day_and_year_boundaries() {
        let leap_days = vec![
            DailyActivity {
                date: "2024-02-28".into(),
                completed_count: 1,
            },
            DailyActivity {
                date: "2024-02-29".into(),
                completed_count: 2,
            },
            DailyActivity {
                date: "2024-03-01".into(),
                completed_count: 1,
            },
        ];
        let march_first = NaiveDate::from_ymd_opt(2024, 3, 1).unwrap();
        let march_second = NaiveDate::from_ymd_opt(2024, 3, 2).unwrap();
        let march_third = NaiveDate::from_ymd_opt(2024, 3, 3).unwrap();
        assert_eq!(summarize(&leap_days, march_first).current_streak_days, 3);
        assert_eq!(summarize(&leap_days, march_second).current_streak_days, 3);
        assert_eq!(summarize(&leap_days, march_third).current_streak_days, 0);

        let year_days = vec![
            DailyActivity {
                date: "2025-12-30".into(),
                completed_count: 1,
            },
            DailyActivity {
                date: "2025-12-31".into(),
                completed_count: 1,
            },
            DailyActivity {
                date: "2026-01-01".into(),
                completed_count: 1,
            },
        ];
        let jan_first = NaiveDate::from_ymd_opt(2026, 1, 1).unwrap();
        assert_eq!(summarize(&year_days, jan_first).current_streak_days, 3);
    }
}
