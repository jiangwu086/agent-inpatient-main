UPDATE cohort_rule_condition
   SET field = 'med',
       field_detail = NULL,
       operator = 'contains',
       value_json = '"泮托拉唑"'::jsonb,
       logic_op = 'AND',
       sort_order = 0
 WHERE cohort_id = 316542568601251840
   AND id = 2;
