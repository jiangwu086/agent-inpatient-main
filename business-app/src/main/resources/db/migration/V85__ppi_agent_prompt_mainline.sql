INSERT INTO prompt_template (
    id, tenant_id, code, name, category, description, created_at, created_by, updated_at, owner_name
) VALUES (
    318500000000000001, 1, 'pt-ppi-single-review', 'PPI-Single 点评模板', 'rx_review',
    '用于 PPI 合理用药点评：读取 CDR 患者资料与 PPI-Single Skill 输出，形成药师可签署的服务记录。',
    now(), 1, now(), '药学部'
) ON CONFLICT DO NOTHING;

INSERT INTO prompt_template_version (
    id, template_id, version, content, variables_json, changelog, status, published_at,
    created_at, created_by, system_prompt
) VALUES (
    318500000000000002,
    318500000000000001,
    1,
    '请基于患者资料、当前 PPI 医嘱和 PPI-Single findings，输出药师点评结论、风险原因、建议动作和医保检查可追溯要点。',
    '["patient","encounter","medication","diagnoses","allergies","ppiFindings"]'::jsonb,
    'PPI 主线演示版本',
    'published',
    now(),
    now(),
    1,
    '你是南充市中心医院临床药师，必须基于结构化患者资料与 PPI-Single 输出作专业判断；不得虚构检查、收费编码或医保支付结论。'
) ON CONFLICT DO NOTHING;

UPDATE prompt_template
   SET current_version_id = 318500000000000002,
       updated_at = now()
 WHERE id = 318500000000000001;

UPDATE agent
   SET code = 'ppi-single-review',
       name = 'PPI 合理用药点评智能体',
       description = 'AI 主动识别住院 PPI 在用医嘱，调用 PPI-Single 外部 Skill，生成药师待办、服务记录、收费候选和医保检查证据包。',
       category = 'rx_review',
       business_category = 'rx_review',
       trigger_types = ARRAY['event','manual']::text[],
       trigger_event = 'medication_order_created',
       high_risk = true,
       stages = ARRAY['inpatient']::text[],
       priority = 'P1',
       updated_at = now(),
       updated_by = 1
 WHERE code = 'abx-rx-review'
   AND deleted_at IS NULL;

UPDATE agent_version av
   SET prompt_template_id = 318500000000000001,
       prompt_inline = NULL,
       tools_json = jsonb_build_array(jsonb_build_object(
           'skillCode', 'ppi_single.v1',
           'name', 'PPI-Single 点评',
           'required', true
       )),
       input_schema_json = '{
         "type":"object",
         "required":["patient","medication","diagnoses"],
         "properties":{
           "patient":{"type":"object"},
           "medication":{"type":"object"},
           "diagnoses":{"type":"array"},
           "allergies":{"type":"array"}
         }
       }'::jsonb,
       output_schema_json = '{
         "type":"object",
         "required":["findings","recommendation","serviceEvidence"],
         "properties":{
           "findings":{"type":"array"},
           "recommendation":{"type":"string"},
           "serviceEvidence":{"type":"object"}
         }
       }'::jsonb,
       change_note = '切换为 PPI-Single 主线，移除抗菌药演示逻辑。'
  FROM agent a
 WHERE av.agent_id = a.id
   AND a.code = 'ppi-single-review'
   AND a.deleted_at IS NULL;

UPDATE agent_trigger_rule atr
   SET rule_type = 'event',
       trigger_event = 'medication_order_created',
       conditions_json = '{
         "drugNameContainsAny":["泮托拉唑","奥美拉唑","兰索拉唑","雷贝拉唑","艾司奥美拉唑"],
         "visitType":"inpatient"
       }'::jsonb,
       description = 'PPI 医嘱创建/同步后自动触发药师待办',
       detail = '命中住院 PPI 在用医嘱时，系统自动创建 PPI 审方任务；药师不需要主动查找患者。',
       enabled = true
  FROM agent a
 WHERE atr.agent_id = a.id
   AND a.code = 'ppi-single-review'
   AND atr.deleted_at IS NULL;

INSERT INTO agent_skill_ref (agent_id, skill_id, skill_type, required, sort_order)
SELECT a.id, s.id, s.skill_type, true, 1
  FROM agent a
  JOIN skill s ON s.code = 'ppi_single.v1' AND s.deleted_at IS NULL
 WHERE a.code = 'ppi-single-review'
   AND a.deleted_at IS NULL
ON CONFLICT (agent_id, skill_id) DO UPDATE
   SET skill_type = EXCLUDED.skill_type,
       required = true,
       sort_order = 1;
