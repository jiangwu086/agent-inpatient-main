UPDATE prompt_template_version
   SET status = 'active',
       published_at = COALESCE(published_at, now())
 WHERE id = 318500000000000002
   AND template_id = 318500000000000001
   AND status IN ('published', 'draft', 'testing');
