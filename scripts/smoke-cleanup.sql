DELETE FROM signups WHERE email LIKE '%@smoke-test.cadsats.dev';
DELETE FROM sponsor_inquiries WHERE email LIKE '%@smoke-test.cadsats.dev';
DELETE FROM fee_reports WHERE what_changed LIKE 'SMOKE TEST%';
DELETE FROM zero_result_searches WHERE query LIKE 'smoketest%';
DELETE FROM sponsor_clicks WHERE referer IS NULL AND created_at > now() - interval '1 day' AND slug = 'ndax';
DELETE FROM pageviews WHERE path = '/smoke-test';
