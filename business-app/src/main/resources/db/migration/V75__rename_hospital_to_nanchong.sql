UPDATE iam_dept
SET name = '南充市中心医院'
WHERE id = 1
  AND (name = '协和医院' OR name = '北京协和医院');
