-- Do children come back to Nora? One line for each week that children started in, and nobody's name.
-- It only reads. Run it on the production database (Replit: Database, Production, SQL runner).
-- Only families with an account are in here. We don't count anybody else, and the privacy page says so.
with nights as (
  select child_id, day, min(day) over (partition by child_id) as first from child_nights
), kids as (
  select
    child_id,
    first,
    current_date - date '1970-01-01' - first as age,
    count(*) as nights,
    count(*) filter (where day - first < 7) as in_week_1,
    bool_or(day - first between 1 and 2)::int as soon,
    bool_or(day - first between 7 and 13)::int as in_week_2,
    bool_or(day - first between 28 and 34)::int as in_week_5
  from nights group by child_id, first
)
select
  date '1970-01-01' + first - (first + 3) % 7 as "Week from Monday",
  count(*) as "Started",
  -- A share is empty until the children in it have had the time.
  round(100 * avg(soon) filter (where age > 2)) as "% back in 2 days",
  round(100 * avg((in_week_1 >= 3)::int) filter (where age > 6)) as "% 3 nights in week 1",
  round(avg(in_week_1) filter (where age > 6), 1) as "Nights in week 1",
  round(100 * avg(in_week_2) filter (where age > 13)) as "% in week 2",
  round(100 * avg(in_week_5) filter (where age > 34)) as "% in week 5",
  count(*) filter (where nights >= 25) as "Whole coats"
from kids group by 1 order by 1 desc;
