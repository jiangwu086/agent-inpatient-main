import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { AppLayout } from '@/layout/AppLayout';
import { PlaceholderPage } from '@/components/Placeholder';
import { SceneStub } from '@/components/SceneStub';

import Login from '@/pages/Login';
import Dashboard from '@/pages/Dashboard';
import PatientList from '@/pages/PatientList';
import PatientDetail from '@/pages/PatientDetail';
import PrescriptionList from '@/pages/PrescriptionList';
import PrescriptionDetail from '@/pages/PrescriptionDetail';
import MonitoringList from '@/pages/MonitoringList';
import AdverseEvents from '@/pages/AdverseEvents';
import DischargeEducation from '@/pages/DischargeEducation';
import CohortList from '@/pages/CohortList';
import CohortEditor from '@/pages/CohortEditor';
import AgentList from '@/pages/AgentList';
import AgentEditor from '@/pages/AgentEditor';
import AgentGroups from '@/pages/AgentGroups';
import AgentExecutionHistory from '@/pages/AgentExecutionHistory';
import Knowledge from '@/pages/Knowledge';
import PromptTemplates from '@/pages/PromptTemplates';
import Skills from '@/pages/Skills';
import ReportList from '@/pages/ReportList';
import ReportDetail from '@/pages/ReportDetail';

import ConnectorList from '@/pages/admin/ConnectorList';
import MappingList from '@/pages/admin/MappingList';
import MappingEditor from '@/pages/admin/MappingEditor';
import DictionaryList from '@/pages/admin/DictionaryList';
import DataQuality from '@/pages/admin/DataQuality';
import DataImport from '@/pages/admin/DataImport';
import AuditLog from '@/pages/admin/AuditLog';
import AgentExecutions from '@/pages/admin/AgentExecutions';
import Users from '@/pages/admin/Users';
import Roles from '@/pages/admin/Roles';
import Departments from '@/pages/admin/Departments';
import Settings from '@/pages/admin/Settings';
import Monitoring from '@/pages/admin/Monitoring';

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <Navigate to="/dashboard" replace /> },

      // 我的工作台
      { path: '/dashboard',                  element: <Dashboard /> },
      { path: '/patients',                   element: <PatientList /> },
      { path: '/patients/:id',               element: <PatientDetail /> },

      // ============ Ⓐ 临床药学服务 ============
      { path: '/prescription-review',     element: <PrescriptionList /> },
      { path: '/prescription-review/:id', element: <PrescriptionDetail /> },
      { path: '/monitoring',              element: <MonitoringList /> },
      {
        path: '/pharmacy-round',
        element: <SceneStub
          eyebrow="临床药学服务"
          title="药学查房"
          description="每日 7:00 自动生成查房助手报告，总结过去 24h 患者全部医疗数据，审核用药方案"
          relatedAgentIds={[1, 33]}
          stats={[
            { key: 'today',   label: '今日生成', value: 47, sub: '心内科 +18',  color: '#0f766e' },
            { key: 'pending', label: '待 review', value: 12, sub: '主任药师',  color: '#d97706' },
            { key: 'flag',    label: '风险提示', value: 8, sub: '需关注用药' },
            { key: 'rate',    label: '采纳率',  value: '89%', sub: '近 7 天', color: '#16a34a' },
          ]}
        />
      },
      {
        path: '/consultations',
        element: <SceneStub
          eyebrow="临床药学服务"
          title="药学会诊"
          description="医生发起会诊请求 → AI 辅助生成药学会诊意见 → 主任药师 review → 出具书面会诊报告"
          relatedAgentIds={[3, 4]}
          stats={[
            { key: 'pending', label: '待回复', value: 5, sub: '24h 内', color: '#dc2626' },
            { key: 'today',   label: '今日完成', value: 3, sub: '会诊报告', color: '#16a34a' },
            { key: 'week',    label: '本周',  value: 14, sub: '会诊总数' },
            { key: 'mdt',     label: 'MDT 会诊', value: 2, sub: '本周', color: '#2563eb' },
          ]}
        />
      },
      {
        path: '/individualized',
        element: <SceneStub
          eyebrow="临床药学服务"
          title="用药方案优化"
          description="基于年龄/体重/肝肾/基因/血药浓度个体化调整 + MTM 多药联用治理 + 重复用药/无效用药排查"
          relatedAgentIds={[6, 7]}
          stats={[
            { key: 'tdm',     label: 'TDM 案例',  value: 28, sub: '本月',     color: '#0f766e' },
            { key: 'mtm',     label: 'MTM 计划',  value: 12, sub: '在执行' },
            { key: 'genetic', label: '基因导向',  value: 4,  sub: '本月 CYP2C9' },
            { key: 'saving', label: '人均减药',   value: '1.8', sub: '种/患者', color: '#16a34a' },
          ]}
        />
      },
      {
        path: '/reconciliation',
        element: <SceneStub
          eyebrow="临床药学服务"
          title="用药重整"
          description="入院 / 转科 / 出院 三个阶段的医嘱重整与用药梳理 + 围术期用药指导"
          relatedAgentIds={[8, 9]}
          stats={[
            { key: 'admit',     label: '入院重整', value: 24, sub: '今日新入院', color: '#2563eb' },
            { key: 'discharge', label: '出院重整', value: 8,  sub: '待出院',     color: '#d97706' },
            { key: 'transfer',  label: '转科重整', value: 3,  sub: '科室间转入' },
            { key: 'periop',    label: '围术期',  value: 5,  sub: '术前/术后' },
          ]}
        />
      },

      // ============ Ⓑ 用药安全 ============
      { path: '/adverse-events', element: <AdverseEvents /> },
      {
        path: '/adr-signals',
        element: <SceneStub
          eyebrow="用药安全"
          title="ADR 风险信号挖掘"
          description="从全院 ADR 数据中挖掘群体性风险信号 · 周/月度自动跑"
          relatedAgentIds={[23]}
          stats={[
            { key: 'signals', label: '本月信号',   value: 3,  sub: '需评估',     color: '#dc2626' },
            { key: 'history', label: '历史累计',   value: 47, sub: '近 12 个月' },
            { key: 'closed',  label: '已闭环',     value: 38, sub: '处置完成',   color: '#16a34a' },
            { key: 'cases',   label: '相关病例',   value: 124, sub: '关联识别' },
          ]}
        />
      },
      {
        path: '/critical-values',
        element: <SceneStub
          eyebrow="用药安全"
          title="危急值响应"
          description="检验危急值触发 → AI 识别相关用药 → 实时通知药师 + 临床医师"
          relatedAgentIds={[2, 22]}
          stats={[
            { key: 'pending',  label: '待响应', value: 2,  sub: '15 分钟内',  color: '#dc2626' },
            { key: 'today',    label: '今日',  value: 8,  sub: '已响应' },
            { key: 'sla',      label: 'SLA 达成率', value: '96%', sub: '近 7 天', color: '#16a34a' },
            { key: 'avg',      label: '平均响应', value: '4.2m', sub: '从触发到处置' },
          ]}
        />
      },

      // ============ Ⓒ 患者教育与随访 ============
      { path: '/discharge-education', element: <DischargeEducation /> },
      {
        path: '/chronic-followup',
        element: <SceneStub
          eyebrow="患者教育与随访"
          title="慢病随访"
          description="高血压/糖尿病/冠心病/脑梗/抗凝患者长期用药指导 · 周/月度依从性随访"
          relatedAgentIds={[26]}
          stats={[
            { key: 'active',   label: '在管患者', value: 312, sub: '5 个慢病专项' },
            { key: 'today',    label: '今日待访', value: 24,  sub: '电话/微信', color: '#d97706' },
            { key: 'adherent', label: '依从性', value: '78%', sub: '本月均值', color: '#16a34a' },
            { key: 'risk',     label: 'INR 异常', value: 3,    sub: '抗凝群组', color: '#dc2626' },
          ]}
        />
      },
      {
        path: '/outpatient-consult',
        element: <SceneStub
          eyebrow="患者教育与随访"
          title="门诊用药咨询"
          description="门诊咨询窗口 + 公众号入口 · AI 即时答复用法用量、相互作用、贮存等"
          relatedAgentIds={[24]}
          stats={[
            { key: 'today',     label: '今日咨询',   value: 47, sub: '门诊窗口 + 公众号' },
            { key: 'realtime',  label: '实时在线',   value: 3,  sub: '排队中', color: '#d97706' },
            { key: 'ai-rate',   label: 'AI 直接回',  value: '72%', sub: '剩余转药师', color: '#16a34a' },
            { key: 'avg-time',  label: '平均时长',   value: '4.5m', sub: '从咨询到完成' },
          ]}
        />
      },
      {
        path: '/pharmacy-clinic',
        element: <SceneStub
          eyebrow="患者教育与随访"
          title="药学门诊"
          description="慢病 / 抗凝 / 肿瘤 / 老年 / 中医 5 大专科药学门诊 · 用药档案建立"
          relatedAgentIds={[29]}
          stats={[
            { key: 'patients', label: '在管档案', value: 187, sub: '5 个专科' },
            { key: 'visits',   label: '本周复诊', value: 28,  sub: '已预约' },
            { key: 'new',      label: '本月新患', value: 12,  sub: '建档' },
            { key: 'review',   label: '方案优化', value: 8,   sub: '本周完成', color: '#16a34a' },
          ]}
        />
      },

      // ============ Ⓓ 处方医嘱点评 ============
      {
        path: '/prescription-audit',
        element: <SceneStub
          eyebrow="处方医嘱点评"
          title="处方点评"
          description="门诊 / 急诊 / 专项处方点评 · 月/季度统计 · 不合格率报告 + 改进建议"
          relatedAgentIds={[10, 13, 14]}
          stats={[
            { key: 'monthly', label: '本月点评', value: 4823, sub: '门急专项汇总' },
            { key: 'invalid', label: '不合格', value: '5.2%', sub: '低于全国均值', color: '#16a34a' },
            { key: 'topdept', label: '问题最多',  value: '骨科', sub: '11.4%', color: '#dc2626' },
            { key: 'reports', label: '生成报告', value: 12,    sub: '科室级 + 全院级' },
          ]}
        />
      },
      {
        path: '/medication-order-audit',
        element: <SceneStub
          eyebrow="处方医嘱点评"
          title="医嘱点评"
          description="抗菌药 / 辅助药 / PPI / 血液制品 / 营养 用药合理性月度点评"
          relatedAgentIds={[11, 15, 16]}
          stats={[
            { key: 'monthly', label: '本月医嘱', value: 12407, sub: '审核条数' },
            { key: 'abx',     label: '抗菌药',   value: '6.8%', sub: '不合格率', color: '#d97706' },
            { key: 'ppi',     label: 'PPI',     value: '4.2%', sub: '不合格率' },
            { key: 'adjuv',   label: '辅助药',  value: '8.1%', sub: '不合格率', color: '#dc2626' },
          ]}
        />
      },
      {
        path: '/tcm-audit',
        element: <SceneStub
          eyebrow="处方医嘱点评"
          title="中药点评"
          description="中药饮片 / 中成药点评 · 辨证论治 / 配伍禁忌 / 超剂量 / 中西联用 合理性"
          relatedAgentIds={[32, 33]}
          stats={[
            { key: 'monthly',   label: '本月点评', value: 1240, sub: '中药处方' },
            { key: 'invalid',   label: '不合格', value: '4.8%', sub: '高于均值', color: '#d97706' },
            { key: 'west-east', label: '中西联用', value: 78,  sub: '需评估' },
            { key: 'reports',   label: '生成报告', value: 3,   sub: '中医科级' },
          ]}
        />
      },
      {
        path: '/pre-audit-rules',
        element: <SceneStub
          eyebrow="处方医嘱点评"
          title="前置审核规则维护"
          description="审方规则库管理 · 禁忌 / 配伍 / 剂量 / 年龄拦截规则 · 持续优化降低误判"
          relatedAgentIds={[12]}
          stats={[
            { key: 'rules',     label: '规则总数', value: 1284, sub: '生效中' },
            { key: 'intercept', label: '本月拦截', value: 412,  sub: '医嘱条数', color: '#dc2626' },
            { key: 'false',     label: '误判率',   value: '2.3%', sub: '需优化', color: '#d97706' },
            { key: 'rejected',  label: '医师拒绝', value: 14,   sub: '本周需复核' },
          ]}
        />
      },

      // ============ Ⓔ 药品评价管理 ============
      {
        path: '/drug-evaluation',
        element: <SceneStub
          eyebrow="药品评价管理"
          title="药品临床综合评价"
          description="安全性 / 有效性 / 经济性 / 适宜性 / 可及性 五维度评价 · 药事委员会决策依据"
          relatedAgentIds={[17]}
          stats={[
            { key: 'inprogress', label: '在评药品',  value: 8,  sub: '本季度' },
            { key: 'completed',  label: '已完成', value: 24, sub: '本年累计', color: '#16a34a' },
            { key: 'avg',       label: '平均得分', value: 82, sub: '满分 100' },
            { key: 'lowest',    label: '最低分',  value: 58, sub: '建议淘汰', color: '#dc2626' },
          ]}
        />
      },
      {
        path: '/new-drug',
        element: <SceneStub
          eyebrow="药品评价管理"
          title="新药引进评估"
          description="新药适应症 / 循证证据 / 价格 / 替代品种 · 准入 / 暂缓建议"
          relatedAgentIds={[18]}
          stats={[
            { key: 'pending', label: '待评估', value: 4, sub: '本月申请', color: '#d97706' },
            { key: 'approved', label: '准入', value: 3, sub: '本季度通过', color: '#16a34a' },
            { key: 'rejected', label: '暂缓', value: 2, sub: '本季度' },
            { key: 'pipeline', label: '关注', value: 7, sub: '后续评估' },
          ]}
        />
      },
      {
        path: '/drug-phaseout',
        element: <SceneStub
          eyebrow="药品评价管理"
          title="药品淘汰清退"
          description="规范同一通用名品规数量 / 精简重复剂型 / 评估长期低效药品 · 提出清退建议"
          relatedAgentIds={[19]}
          stats={[
            { key: 'candidates', label: '清退候选', value: 24, sub: '本半年',     color: '#d97706' },
            { key: 'duplicates', label: '重复品规', value: 156, sub: '通用名重复' },
            { key: 'lowuse',     label: '长期低用', value: 38,  sub: '12 个月低于阈值' },
            { key: 'cleared',    label: '已清退', value: 12,  sub: '本年累计', color: '#16a34a' },
          ]}
        />
      },
      {
        path: '/tcm-evaluation',
        element: <SceneStub
          eyebrow="药品评价管理"
          title="中药临床综合评价"
          description="中药 / 中成药安全性 / 疗效 / 价格 / 临床适配性评价 · 合理使用建议"
          relatedAgentIds={[34]}
          stats={[
            { key: 'inprogress', label: '在评中药', value: 5,  sub: '本季度' },
            { key: 'completed',  label: '已完成',  value: 12, sub: '本年累计' },
            { key: 'avg',       label: '平均得分', value: 76, sub: '满分 100' },
            { key: 'adverse',   label: '不良反应', value: 8,  sub: '需关注', color: '#d97706' },
          ]}
        />
      },

      // ============ Ⓕ 药事管控 ============
      {
        path: '/centralized-procurement',
        element: <SceneStub
          eyebrow="药事管控"
          title="集采药品管理"
          description="集采任务量分配 + 各科室完成度统计 + 替代使用监管 · 完成集采任务指标"
          relatedAgentIds={[20, 36]}
          stats={[
            { key: 'tasks',     label: '集采品种', value: 248, sub: '本年度' },
            { key: 'achieved',  label: '完成率',  value: '86%', sub: '全院均值', color: '#16a34a' },
            { key: 'gap',       label: '差距科室', value: 4,    sub: '低于 70%', color: '#dc2626' },
            { key: 'savings',   label: '医保结余', value: '¥420w', sub: '本季度', color: '#16a34a' },
          ]}
        />
      },
      {
        path: '/essential-medication',
        element: <SceneStub
          eyebrow="药事管控"
          title="基药 & 医保药品使用评价"
          description="基药配备率 / 使用率监测 + 医保合规使用 + 违规用药管控"
          relatedAgentIds={[21]}
          stats={[
            { key: 'basic-rate', label: '基药配备率', value: '92%', sub: '高于全省', color: '#16a34a' },
            { key: 'use-rate',   label: '基药使用率', value: '68%', sub: '需提升',   color: '#d97706' },
            { key: 'violations', label: '医保违规', value: 28,    sub: '本月预警',  color: '#dc2626' },
            { key: 'restricted', label: '受限药品', value: 124,   sub: '在管' },
          ]}
        />
      },
      {
        path: '/drg-control',
        element: <SceneStub
          eyebrow="药事管控"
          title="DRG/DIP 用药管控"
          description="诊疗组用药结构优化 · 药占比 / 不合理耗材及药品费用 · 疗效与医保合规兼顾"
          relatedAgentIds={[37]}
          stats={[
            { key: 'drug-ratio', label: '药占比', value: '29.4%', sub: '本月', color: '#16a34a' },
            { key: 'groups',     label: '受控组', value: 87,    sub: 'DRG 病种组' },
            { key: 'overrun',    label: '超额警示', value: 12,   sub: '本周',  color: '#dc2626' },
            { key: 'savings',    label: '本月节约', value: '¥186w', sub: '相比基线' },
          ]}
        />
      },
      {
        path: '/drug-expiry',
        element: <SceneStub
          eyebrow="药事管控"
          title="药品有效期监管"
          description="药品有效期监控 + 异常增长品种动态监管 · 自动预警避免浪费"
          relatedAgentIds={[35]}
          stats={[
            { key: 'expiring30', label: '30 天内到期', value: 18, sub: '需立即处置', color: '#dc2626' },
            { key: 'expiring90', label: '90 天内', value: 47,    sub: '关注', color: '#d97706' },
            { key: 'anomaly',    label: '异常增长', value: 6,   sub: '本周新增' },
            { key: 'savings',    label: '本年减损', value: '¥85w', sub: '相比上年', color: '#16a34a' },
          ]}
        />
      },

      // ============ Ⓖ 智能体平台 ============
      { path: '/agents',                element: <AgentList /> },
      { path: '/agents/new',            element: <AgentEditor /> },
      { path: '/agents/:id',            element: <AgentEditor /> },
      { path: '/agents/:id/executions', element: <AgentExecutionHistory /> },
      { path: '/agent-groups',          element: <AgentGroups /> },
      { path: '/cohorts',               element: <CohortList /> },
      { path: '/cohorts/new',           element: <CohortEditor /> },
      { path: '/cohorts/:id',           element: <CohortEditor /> },
      { path: '/reports',               element: <ReportList /> },
      { path: '/reports/:id',           element: <ReportDetail /> },
      { path: '/knowledge',             element: <Knowledge /> },
      { path: '/prompts',               element: <PromptTemplates /> },
      { path: '/skills',                element: <Skills /> },

      // ============ Ⓗ 管理后台 ============
      { path: '/admin/connectors',       element: <ConnectorList /> },
      { path: '/admin/mappings',         element: <MappingList /> },
      { path: '/admin/mappings/:id',     element: <MappingEditor /> },
      { path: '/admin/dictionaries',     element: <DictionaryList /> },
      { path: '/admin/data-quality',     element: <DataQuality /> },
      { path: '/admin/data-import',      element: <DataImport /> },
      { path: '/admin/users',            element: <Users /> },
      { path: '/admin/roles',            element: <Roles /> },
      { path: '/admin/depts',            element: <Departments /> },
      { path: '/admin/audit-logs',       element: <AuditLog /> },
      { path: '/admin/agent-executions', element: <AgentExecutions /> },
      { path: '/admin/settings',         element: <Settings /> },
      { path: '/admin/monitoring',       element: <Monitoring /> },

      { path: '*', element: <PlaceholderPage title="页面未找到" description="404 - 此路径未配置" /> },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
