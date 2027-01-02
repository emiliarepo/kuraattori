UPDATE kuraattori_user_exhibition
SET rating = CASE rating WHEN 'up' THEN '4' WHEN 'down' THEN '2' END
WHERE rating IN ('up', 'down');
