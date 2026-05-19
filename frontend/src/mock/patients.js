export const patients = [
    // ─────────────────────────────────────────────────────────────
    // 1) 王某某 — 急性 NSTEMI（高危 / 心内 ICU）
    // ─────────────────────────────────────────────────────────────
    {
        id: 1001,
        mrn: '100012345',
        hzNo: 'HZ2026-100345',
        name: '王某某',
        gender: 'male',
        age: 68,
        ageUnit: 'year',
        birthDate: '1957-11-03',
        phone: '138****6731',
        emergencyContact: { name: '王某', relation: '配偶', phone: '139****2104' },
        insuranceType: '职工医保',
        admissionRoute: '急诊',
        bedNo: '02-15',
        deptName: '心血管内科 ICU',
        attendingPhysician: '刘大夫',
        resident: '陈大夫',
        admittedAt: '2026-05-15T10:30:00Z',
        lengthOfStayDays: 3,
        vitals: {
            heightCm: 172, weightKg: 75, bmi: 25.4,
            t: 36.8, p: 96, r: 20, bpSys: 152, bpDia: 88, spo2: 95,
        },
        chiefComplaint: '胸痛 3 小时',
        presentIllness: '患者 3 小时前在家中休息时突发胸骨后压榨样疼痛，向左肩背部放射，伴大汗、恶心，' +
            '含服硝酸甘油后症状未明显缓解。120 急诊送入我院，急诊查心电图示 V2-V5 ST 段压低 0.1-0.2mV、' +
            'T 波倒置，cTnI 0.05 → 2.8 ng/mL（6h 内动态升高），诊断「急性非 ST 段抬高型心肌梗死」' +
            '收入心内 ICU 进一步监护治疗。',
        pastHistory: [
            '2 型糖尿病 10 年（口服二甲双胍 + 格列美脲控制）',
            '慢性肾脏病 CKD 3 期 2 年',
            '高血压病 8 年（最高 180/100 mmHg）',
            '高脂血症 5 年',
        ],
        surgicalHistory: ['2018 年阑尾切除术（外院）'],
        bloodTransfusion: '无',
        familyHistory: '父亲死于「心肌梗死」（72 岁），母亲患高血压',
        socialHistory: {
            smoking: '吸烟 40 年，20 支/日，未戒',
            drinking: '偶饮白酒',
            occupation: '退休工人',
            birthPlace: '河北邯郸',
        },
        marriageHistory: '已婚，育有 1 子 1 女，配偶及子女体健',
        allergyDetails: [
            { substance: '青霉素', reaction: '皮疹', severity: 'moderate' },
            { substance: '磺胺类', reaction: '皮疹', severity: 'mild' },
        ],
        allergies: ['青霉素', '磺胺'],
        admissionDiagnoses: [
            { code: 'I21.401', name: '急性非 ST 段抬高型心肌梗死', primary: true },
            { code: 'E11.900', name: '2 型糖尿病' },
            { code: 'N18.300', name: '慢性肾脏病 CKD 3 期' },
            { code: 'I10.x00', name: '高血压病 3 级（极高危）' },
            { code: 'E78.500', name: '高脂血症' },
        ],
        currentDiagnoses: [
            { code: 'I21.401', name: '急性非 ST 段抬高型心肌梗死', primary: true },
            { code: 'E11.900', name: '2 型糖尿病' },
            { code: 'N18.300', name: '慢性肾脏病 CKD 3 期' },
            { code: 'I10.x00', name: '高血压病 3 级' },
        ],
        primaryDiagnosis: '急性 NSTEMI',
        medications: [
            {
                id: 1, drug: '万古霉素', spec: '0.5g/瓶', dose: '1g', freq: 'q12h', route: 'iv gtt',
                startedAt: '2026-05-18T09:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '导管相关血流感染经验性治疗', isAntibiotic: true, isHighRisk: true,
                aiFlag: 'high', aiNote: 'eGFR 28 mL/min，建议剂量调整为 1g q24h',
            },
            {
                id: 2, drug: '阿托伐他汀钙片', spec: '20mg', dose: '20mg', freq: 'qn', route: 'po',
                startedAt: '2026-05-15T18:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '强化降脂稳定斑块',
                aiFlag: 'medium', aiNote: '与红霉素潜在相互作用',
            },
            {
                id: 3, drug: '阿司匹林肠溶片', spec: '100mg', dose: '100mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-15T18:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '抗血小板（双抗一线）', isAnticoagulant: true,
            },
            {
                id: 4, drug: '替格瑞洛片', spec: '90mg', dose: '90mg', freq: 'bid', route: 'po',
                startedAt: '2026-05-15T18:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '抗血小板（双抗二线，负荷剂量 180mg）', isAnticoagulant: true, isHighRisk: true,
            },
            {
                id: 5, drug: '美托洛尔缓释片', spec: '47.5mg', dose: '23.75mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-15T18:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '控制心率、降低心肌耗氧',
            },
            {
                id: 6, drug: '依诺肝素钠注射液', spec: '4000IU/支', dose: '6000IU', freq: 'q12h', route: 'sc',
                startedAt: '2026-05-15T18:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '抗凝（NSTEMI 标准治疗）', isAnticoagulant: true, isHighRisk: true,
            },
            {
                id: 7, drug: '硝酸甘油注射液', spec: '5mg/支', dose: '5mg', freq: 'prn', route: 'iv pump',
                startedAt: '2026-05-15T18:00:00Z', type: 'temp', prescriber: '刘大夫',
                purpose: '胸痛发作时扩冠',
            },
        ],
        labResults: [
            {
                panel: '心肌损伤标志物', measuredAt: '2026-05-18T06:30:00Z', sampleType: '静脉血',
                items: [
                    { name: '肌钙蛋白 I', shortName: 'cTnI', value: 3.2, unit: 'ng/mL', refHigh: 0.04, flag: 'critical' },
                    { name: '肌酸激酶同工酶', shortName: 'CK-MB', value: 38, unit: 'U/L', refHigh: 25, flag: 'high' },
                    { name: '肌红蛋白', shortName: 'MYO', value: 156, unit: 'ng/mL', refHigh: 110, flag: 'high' },
                    { name: 'B 型钠尿肽', shortName: 'BNP', value: 612, unit: 'pg/mL', refHigh: 100, flag: 'high' },
                ],
            },
            {
                panel: '血常规', measuredAt: '2026-05-18T06:30:00Z', sampleType: '静脉血',
                items: [
                    { name: '白细胞计数', shortName: 'WBC', value: 9.8, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, flag: 'high' },
                    { name: '中性粒细胞百分比', shortName: 'NE%', value: 78, unit: '%', refLow: 40, refHigh: 75, flag: 'high' },
                    { name: '血红蛋白', shortName: 'Hb', value: 128, unit: 'g/L', refLow: 130, refHigh: 175, flag: 'low' },
                    { name: '血小板', shortName: 'PLT', value: 215, unit: '×10⁹/L', refLow: 125, refHigh: 350, flag: 'normal' },
                ],
            },
            {
                panel: '肾功能', measuredAt: '2026-05-18T06:30:00Z',
                items: [
                    { name: '尿素氮', shortName: 'BUN', value: 11.2, unit: 'mmol/L', refLow: 3.1, refHigh: 8.0, flag: 'high' },
                    { name: '肌酐', shortName: 'CR', value: 188, unit: 'μmol/L', refLow: 57, refHigh: 111, flag: 'high' },
                    { name: '肾小球滤过率', shortName: 'eGFR', value: 28, unit: 'mL/min/1.73m²', refLow: 90, flag: 'critical' },
                ],
            },
            {
                panel: '电解质', measuredAt: '2026-05-18T06:30:00Z',
                items: [
                    { name: '血钾', shortName: 'K+', value: 5.1, unit: 'mmol/L', refLow: 3.5, refHigh: 5.5, flag: 'high' },
                    { name: '血钠', shortName: 'Na+', value: 139, unit: 'mmol/L', refLow: 136, refHigh: 145, flag: 'normal' },
                    { name: '血氯', shortName: 'Cl-', value: 102, unit: 'mmol/L', refLow: 96, refHigh: 108, flag: 'normal' },
                ],
            },
            {
                panel: '血脂', measuredAt: '2026-05-16T06:30:00Z',
                items: [
                    { name: '总胆固醇', shortName: 'TC', value: 6.2, unit: 'mmol/L', refHigh: 5.18, flag: 'high' },
                    { name: '低密度脂蛋白', shortName: 'LDL-C', value: 4.1, unit: 'mmol/L', refHigh: 3.37, flag: 'high' },
                    { name: '高密度脂蛋白', shortName: 'HDL-C', value: 0.92, unit: 'mmol/L', refLow: 1.04, flag: 'low' },
                    { name: '甘油三酯', shortName: 'TG', value: 2.4, unit: 'mmol/L', refHigh: 1.7, flag: 'high' },
                ],
            },
            {
                panel: '凝血功能', measuredAt: '2026-05-18T06:30:00Z',
                items: [
                    { name: '凝血酶原时间', shortName: 'PT', value: 12.8, unit: 's', refLow: 11, refHigh: 13.5, flag: 'normal' },
                    { name: '部分凝血活酶时间', shortName: 'APTT', value: 38.2, unit: 's', refLow: 24, refHigh: 36, flag: 'high' },
                    { name: 'D-二聚体', shortName: 'DD', value: 0.86, unit: 'μg/mL', refHigh: 0.5, flag: 'high' },
                ],
            },
        ],
        microbiology: [
            {
                sample: '深静脉导管尖端培养', collectedAt: '2026-05-17T15:00:00Z',
                method: '培养',
                result: '检出：表皮葡萄球菌',
                sensitivity: [
                    { drug: '万古霉素', result: 'S' },
                    { drug: '利奈唑胺', result: 'S' },
                    { drug: '苯唑西林', result: 'R' },
                ],
            },
        ],
        imagings: [
            {
                type: '心电图 ECG', site: '12 导联',
                examinedAt: '2026-05-15T10:35:00Z',
                finding: '窦性心律，心率 96 bpm，V2-V5 ST 段压低 0.1-0.2 mV，T 波倒置',
                conclusion: '考虑非 ST 段抬高型心肌缺血',
            },
            {
                type: '心脏超声 UCG', site: '心脏',
                examinedAt: '2026-05-16T10:00:00Z',
                finding: '左室前壁中下段室壁运动减低，LVEF 48%，左房轻度增大',
                conclusion: '节段性室壁运动异常，左室收缩功能轻度减低',
            },
        ],
        progressNotes: [
            {
                date: '2026-05-18', type: '上级查房',
                note: '刘主任查房：患者胸痛较入院明显缓解，cTnI 较前下降（12.5 → 3.2），但仍处于高位。' +
                    'eGFR 28 mL/min，万古霉素剂量需调整。继续双抗、依诺肝素抗凝、强化他汀。' +
                    '建议病情稳定后 48-72h 内择期行冠脉造影。',
                by: '刘主任医师',
            },
            {
                date: '2026-05-16', type: '日常病程',
                note: '患者诉胸痛较前减轻，无再发胸闷、气促。心电监护：HR 78-92 bpm，BP 138-152/82-90 mmHg。' +
                    'cTnI 峰值 12.5 ng/mL，6h 后开始下降。继续目前方案。',
                by: '陈大夫 / 住院医师',
            },
            {
                date: '2026-05-15', type: '首次病程',
                note: '老年男性，急性起病。结合胸痛症状、ECG 动态变化、cTnI 升高，急性 NSTEMI 诊断明确。' +
                    'GRACE 评分 146 分（高危），TIMI 评分 5 分。CKD 3 期合并存在，需注意造影剂肾病风险。',
                by: '陈大夫 / 住院医师',
            },
        ],
        intakeOutput: [
            { date: '2026-05-18', intake: 2150, output: 1900, urine: 1750 },
            { date: '2026-05-17', intake: 2280, output: 2050, urine: 1900 },
            { date: '2026-05-16', intake: 2400, output: 2200, urine: 2050 },
        ],
        riskLevel: 'high',
        aiAlerts: 2,
        tags: ['新入院', 'CKD3', '双抗'],
        heightCm: 172, weightKg: 75, bmi: 25.4, egfr: 28,
        pastConditions: ['2型糖尿病 10y', 'CKD3 2y'],
        currentMedications: [
            { id: 1, drugName: '万古霉素', dosage: '1g', frequency: 'q12h', route: 'iv',
                startedAt: '2026-05-18T09:00:00Z', status: 'active', aiFlag: 'high', aiNote: '剂量需调整 (eGFR 28)' },
            { id: 2, drugName: '阿托伐他汀', dosage: '20mg', frequency: 'qn', route: 'po',
                startedAt: '2026-05-17T14:00:00Z', status: 'active', aiFlag: 'medium', aiNote: '与红霉素相互作用' },
            { id: 3, drugName: '阿司匹林', dosage: '100mg', frequency: 'qd', route: 'po',
                startedAt: '2026-05-15T18:00:00Z', status: 'active' },
            { id: 4, drugName: '美托洛尔', dosage: '25mg', frequency: 'bid', route: 'po',
                startedAt: '2026-05-15T18:00:00Z', status: 'active' },
            { id: 5, drugName: '硝酸甘油', dosage: '5mg', frequency: 'prn', route: 'sl',
                startedAt: '2026-05-15T18:00:00Z', status: 'active' },
        ],
        observations: [
            { code: 'egfr', label: 'eGFR', values: [
                    { value: 45, unit: 'ml/min', observedAt: '2026-05-13' },
                    { value: 42, unit: 'ml/min', observedAt: '2026-05-14' },
                    { value: 35, unit: 'ml/min', observedAt: '2026-05-15' },
                    { value: 32, unit: 'ml/min', observedAt: '2026-05-17' },
                    { value: 28, unit: 'ml/min', observedAt: '2026-05-18', abnormal: 'low' },
                ] },
            { code: 'k', label: 'K+', values: [
                    { value: 4.2, unit: 'mmol/L', observedAt: '2026-05-14' },
                    { value: 4.5, unit: 'mmol/L', observedAt: '2026-05-16' },
                    { value: 4.8, unit: 'mmol/L', observedAt: '2026-05-17' },
                    { value: 5.1, unit: 'mmol/L', observedAt: '2026-05-18', abnormal: 'high' },
                ] },
            { code: 'ctni', label: 'cTnI', values: [
                    { value: 0.05, unit: 'ng/mL', observedAt: '2026-05-15T08:00:00Z' },
                    { value: 2.8, unit: 'ng/mL', observedAt: '2026-05-15T14:00:00Z', abnormal: 'high' },
                    { value: 12.5, unit: 'ng/mL', observedAt: '2026-05-15T20:00:00Z', abnormal: 'high' },
                    { value: 8.1, unit: 'ng/mL', observedAt: '2026-05-16' },
                    { value: 3.2, unit: 'ng/mL', observedAt: '2026-05-17' },
                ] },
        ],
    },
    // ─────────────────────────────────────────────────────────────
    // 2) 李某某 — 房颤 + 高血压（中危 / 心内）
    // ─────────────────────────────────────────────────────────────
    {
        id: 1002,
        mrn: '100012346',
        hzNo: 'HZ2026-100346',
        name: '李某某',
        gender: 'female',
        age: 72,
        ageUnit: 'year',
        birthDate: '1953-06-21',
        phone: '139****8821',
        emergencyContact: { name: '李某', relation: '女儿', phone: '136****5512' },
        insuranceType: '居民医保',
        admissionRoute: '门诊',
        bedNo: '03-08',
        deptName: '心血管内科',
        attendingPhysician: '王大夫',
        resident: '张大夫',
        admittedAt: '2026-05-12T08:00:00Z',
        lengthOfStayDays: 6,
        vitals: {
            heightCm: 158, weightKg: 62, bmi: 24.8,
            t: 36.6, p: 108, r: 18, bpSys: 162, bpDia: 92, spo2: 97,
        },
        chiefComplaint: '反复心悸 5 年，加重伴胸闷 3 天',
        presentIllness: '患者 5 年前无明显诱因出现心悸，外院查心电图示「心房颤动」，长期口服美托洛尔控制心率。' +
            '3 天前心悸再次加重，伴胸闷、活动耐力下降，自测脉搏不规则约 110 次/分，' +
            '门诊查心电图示快速性心房颤动，收入院进一步评估抗凝及节律治疗。',
        pastHistory: [
            '心房颤动 5 年（持续性）',
            '高血压病 15 年（最高 175/100 mmHg）',
            '2 型糖尿病 8 年',
            '骨质疏松 3 年',
        ],
        surgicalHistory: ['2010 年子宫肌瘤切除术（外院）'],
        bloodTransfusion: '无',
        familyHistory: '母亲患高血压、脑梗死病史',
        socialHistory: {
            smoking: '否认',
            drinking: '否认',
            occupation: '退休教师',
            birthPlace: '北京',
        },
        marriageHistory: '已婚已育，配偶 5 年前因肺癌过世',
        allergyDetails: [
            { substance: '头孢类', reaction: '皮疹', severity: 'moderate' },
        ],
        allergies: ['头孢类'],
        admissionDiagnoses: [
            { code: 'I48.x01', name: '持续性心房颤动', primary: true },
            { code: 'I10.x00', name: '高血压病 3 级（极高危）' },
            { code: 'E11.900', name: '2 型糖尿病' },
            { code: 'M81.900', name: '骨质疏松症' },
        ],
        currentDiagnoses: [
            { code: 'I48.x01', name: '持续性心房颤动', primary: true },
            { code: 'I10.x00', name: '高血压病 3 级' },
            { code: 'E11.900', name: '2 型糖尿病' },
        ],
        primaryDiagnosis: '房颤 + 高血压',
        medications: [
            {
                id: 1, drug: '达比加群酯胶囊', spec: '110mg', dose: '110mg', freq: 'bid', route: 'po',
                startedAt: '2026-05-12T09:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: '抗凝（CHA₂DS₂-VASc 5 分）', isAnticoagulant: true, isHighRisk: true,
                aiFlag: 'medium', aiNote: '高龄患者建议密切监测出血',
            },
            {
                id: 2, drug: '美托洛尔缓释片', spec: '47.5mg', dose: '47.5mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-12T09:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: '心室率控制',
            },
            {
                id: 3, drug: '地高辛片', spec: '0.25mg', dose: '0.125mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-13T09:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: '联合控制心率', isHighRisk: true,
                aiFlag: 'medium', aiNote: '老年女性，注意地高辛血药浓度',
            },
            {
                id: 4, drug: '苯磺酸氨氯地平片', spec: '5mg', dose: '5mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-12T09:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: '降压',
            },
            {
                id: 5, drug: '二甲双胍片', spec: '0.5g', dose: '0.5g', freq: 'tid', route: 'po',
                startedAt: '2026-05-12T09:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: '降糖',
            },
        ],
        labResults: [
            {
                panel: '血常规', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '白细胞计数', shortName: 'WBC', value: 6.2, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, flag: 'normal' },
                    { name: '血红蛋白', shortName: 'Hb', value: 118, unit: 'g/L', refLow: 115, refHigh: 150, flag: 'normal' },
                    { name: '血小板', shortName: 'PLT', value: 188, unit: '×10⁹/L', refLow: 125, refHigh: 350, flag: 'normal' },
                ],
            },
            {
                panel: '肾功能', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '尿素氮', shortName: 'BUN', value: 6.8, unit: 'mmol/L', refLow: 3.1, refHigh: 8.0, flag: 'normal' },
                    { name: '肌酐', shortName: 'CR', value: 92, unit: 'μmol/L', refLow: 41, refHigh: 73, flag: 'high' },
                    { name: '肾小球滤过率', shortName: 'eGFR', value: 58, unit: 'mL/min/1.73m²', refLow: 90, flag: 'low' },
                ],
            },
            {
                panel: '凝血功能', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '凝血酶原时间', shortName: 'PT', value: 13.2, unit: 's', refLow: 11, refHigh: 13.5, flag: 'normal' },
                    { name: '国际标准化比值', shortName: 'INR', value: 1.12, unit: '', refLow: 0.8, refHigh: 1.2, flag: 'normal' },
                    { name: '部分凝血活酶时间', shortName: 'APTT', value: 42.1, unit: 's', refLow: 24, refHigh: 36, flag: 'high' },
                    { name: 'D-二聚体', shortName: 'DD', value: 0.62, unit: 'μg/mL', refHigh: 0.5, flag: 'high' },
                ],
            },
            {
                panel: '电解质', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '血钾', shortName: 'K+', value: 3.8, unit: 'mmol/L', refLow: 3.5, refHigh: 5.5, flag: 'normal' },
                    { name: '血钠', shortName: 'Na+', value: 141, unit: 'mmol/L', refLow: 136, refHigh: 145, flag: 'normal' },
                ],
            },
            {
                panel: '心衰标志物', measuredAt: '2026-05-15T06:30:00Z',
                items: [
                    { name: 'N 末端 B 型钠尿肽前体', shortName: 'NT-proBNP', value: 486, unit: 'pg/mL', refHigh: 300, flag: 'high' },
                ],
            },
        ],
        imagings: [
            {
                type: '心电图 ECG', site: '12 导联',
                examinedAt: '2026-05-12T08:30:00Z',
                finding: 'P 波消失，代之以大小不等、形态各异的 f 波，RR 间期绝对不齐，心室率约 108 bpm',
                conclusion: '快速性心房颤动',
            },
            {
                type: '经食道心脏超声 TEE', site: '心脏',
                examinedAt: '2026-05-14T10:00:00Z',
                finding: '左房 42 mm（增大），左心耳未见明确血栓，自发显影（+），LVEF 56%',
                conclusion: '左房增大，左心耳自发显影，未见血栓',
            },
        ],
        progressNotes: [
            {
                date: '2026-05-17', type: '日常病程',
                note: '心率控制可（70-85 bpm），无心悸、胸闷再发。达比加群抗凝中，无出血表现。' +
                    '复查 NT-proBNP 较入院下降。继续观察。',
                by: '张大夫 / 住院医师',
            },
            {
                date: '2026-05-12', type: '首次病程',
                note: '老年女性持续性房颤，CHA₂DS₂-VASc 5 分（高危），HAS-BLED 3 分。' +
                    '抗凝指征明确，考虑年龄及肾功能（eGFR 58），选用达比加群 110mg bid。',
                by: '张大夫 / 住院医师',
            },
        ],
        riskLevel: 'medium',
        aiAlerts: 1,
        tags: ['抗凝监护', '房颤'],
        heightCm: 158, weightKg: 62, bmi: 24.8, egfr: 58,
        pastConditions: ['高血压 15y', '房颤 5y'],
    },
    // ─────────────────────────────────────────────────────────────
    // 3) 赵某某 — 急性心衰（高危 / 心内 ICU）
    // ─────────────────────────────────────────────────────────────
    {
        id: 1003,
        mrn: '100012347',
        hzNo: 'HZ2026-100347',
        name: '赵某某',
        gender: 'male',
        age: 55,
        ageUnit: 'year',
        birthDate: '1970-09-15',
        phone: '137****3382',
        emergencyContact: { name: '赵某', relation: '妻子', phone: '138****7798' },
        insuranceType: '职工医保',
        admissionRoute: '急诊',
        bedNo: '01-22',
        deptName: '心血管内科 ICU',
        attendingPhysician: '陈大夫',
        resident: '周大夫',
        admittedAt: '2026-05-18T03:15:00Z',
        lengthOfStayDays: 1,
        vitals: {
            heightCm: 175, weightKg: 88, bmi: 28.7,
            t: 36.5, p: 124, r: 28, bpSys: 95, bpDia: 60, spo2: 88,
        },
        chiefComplaint: '气促、不能平卧 6 小时',
        presentIllness: '患者夜间睡眠中突发气促、端坐呼吸、咳粉红色泡沫样痰，伴大汗、心悸。' +
            '120 急诊到院，查血压 95/60 mmHg，SpO2 88%（鼻导管 5L/min），双肺满布湿啰音，' +
            'BNP 4862 pg/mL，胸片示双肺水肿，诊断「急性失代偿性心力衰竭」，急诊收入心内 ICU。',
        pastHistory: [
            '扩张型心肌病 3 年',
            '高血压病 10 年',
            '陈旧性前壁心肌梗死（2020 年）',
            'PCI 术后（2020 年植入支架 2 枚）',
        ],
        surgicalHistory: ['2020-03 经皮冠脉介入治疗（PCI，前降支 + 回旋支支架植入）'],
        bloodTransfusion: '无',
        familyHistory: '父亲冠心病史，兄长心肌梗死病史',
        socialHistory: {
            smoking: '吸烟 30 年，30 支/日',
            drinking: '饮白酒 200 mL/日 × 25 年',
            occupation: '货车司机',
            birthPlace: '山东济宁',
        },
        marriageHistory: '已婚，育有 1 子',
        allergyDetails: [
            { substance: '青霉素', reaction: '皮疹', severity: 'moderate' },
        ],
        allergies: ['青霉素'],
        admissionDiagnoses: [
            { code: 'I50.001', name: '急性左心衰竭', primary: true },
            { code: 'I42.000', name: '扩张型心肌病' },
            { code: 'I25.201', name: '陈旧性心肌梗死' },
            { code: 'Z95.500', name: '冠脉支架植入术后' },
            { code: 'I10.x00', name: '高血压病 3 级' },
        ],
        currentDiagnoses: [
            { code: 'I50.001', name: '急性失代偿性心力衰竭（NYHA IV 级）', primary: true },
            { code: 'I42.000', name: '扩张型心肌病' },
            { code: 'I25.201', name: '陈旧性心肌梗死' },
            { code: 'J96.001', name: 'I 型呼吸衰竭' },
        ],
        primaryDiagnosis: '急性心衰',
        medications: [
            {
                id: 1, drug: '注射用呋塞米', spec: '20mg/支', dose: '40mg', freq: 'q6h', route: 'iv',
                startedAt: '2026-05-18T03:30:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '强力利尿减容', isHighRisk: true,
                aiFlag: 'high', aiNote: '密切监测电解质、血压、尿量',
            },
            {
                id: 2, drug: '硝普钠注射液', spec: '50mg/瓶', dose: '50mg', freq: 'iv pump 0.5-3μg/kg/min', route: 'iv pump',
                startedAt: '2026-05-18T03:45:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '扩血管降低前后负荷', isHighRisk: true,
                aiFlag: 'high', aiNote: '避光使用，限 24h，监测氰化物中毒',
            },
            {
                id: 3, drug: '注射用重组人脑利钠肽', spec: '0.5mg/瓶', dose: '1.5μg/kg 负荷 + 0.0075μg/kg/min', freq: 'iv pump', route: 'iv pump',
                startedAt: '2026-05-18T04:00:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '扩血管、利钠、抑制 RAAS',
            },
            {
                id: 4, drug: '多巴胺注射液', spec: '20mg/支', dose: '3μg/kg/min', freq: 'iv pump', route: 'iv pump',
                startedAt: '2026-05-18T05:00:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '小剂量肾灌注', isHighRisk: true,
            },
            {
                id: 5, drug: '阿司匹林肠溶片', spec: '100mg', dose: '100mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-18T08:00:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '抗血小板（陈旧性心梗）', isAnticoagulant: true,
            },
            {
                id: 6, drug: '阿托伐他汀钙片', spec: '20mg', dose: '20mg', freq: 'qn', route: 'po',
                startedAt: '2026-05-18T08:00:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '调脂、稳定斑块',
            },
        ],
        labResults: [
            {
                panel: '心衰标志物', measuredAt: '2026-05-18T04:00:00Z',
                items: [
                    { name: 'B 型钠尿肽', shortName: 'BNP', value: 4862, unit: 'pg/mL', refHigh: 100, flag: 'critical' },
                    { name: '肌钙蛋白 I', shortName: 'cTnI', value: 0.18, unit: 'ng/mL', refHigh: 0.04, flag: 'high' },
                ],
            },
            {
                panel: '血气分析', measuredAt: '2026-05-18T03:30:00Z', sampleType: '动脉血',
                items: [
                    { name: 'pH', value: 7.31, unit: '', refLow: 7.35, refHigh: 7.45, flag: 'low' },
                    { name: 'PaO₂', value: 58, unit: 'mmHg', refLow: 80, refHigh: 100, flag: 'critical' },
                    { name: 'PaCO₂', value: 32, unit: 'mmHg', refLow: 35, refHigh: 45, flag: 'low' },
                    { name: 'Lac', value: 3.8, unit: 'mmol/L', refLow: 0.5, refHigh: 1.7, flag: 'high' },
                ],
            },
            {
                panel: '肾功能', measuredAt: '2026-05-18T04:00:00Z',
                items: [
                    { name: '尿素氮', shortName: 'BUN', value: 12.5, unit: 'mmol/L', refLow: 3.1, refHigh: 8.0, flag: 'high' },
                    { name: '肌酐', shortName: 'CR', value: 156, unit: 'μmol/L', refLow: 57, refHigh: 111, flag: 'high' },
                    { name: '肾小球滤过率', shortName: 'eGFR', value: 48, unit: 'mL/min/1.73m²', refLow: 90, flag: 'low' },
                ],
            },
            {
                panel: '电解质', measuredAt: '2026-05-18T04:00:00Z',
                items: [
                    { name: '血钾', shortName: 'K+', value: 3.2, unit: 'mmol/L', refLow: 3.5, refHigh: 5.5, flag: 'low' },
                    { name: '血钠', shortName: 'Na+', value: 132, unit: 'mmol/L', refLow: 136, refHigh: 145, flag: 'low' },
                    { name: '血氯', shortName: 'Cl-', value: 96, unit: 'mmol/L', refLow: 96, refHigh: 108, flag: 'normal' },
                ],
            },
            {
                panel: '肝功能', measuredAt: '2026-05-18T04:00:00Z',
                items: [
                    { name: '丙氨酸氨基转移酶', shortName: 'ALT', value: 88, unit: 'U/L', refLow: 7, refHigh: 40, flag: 'high' },
                    { name: '天门冬氨酸氨基转移酶', shortName: 'AST', value: 124, unit: 'U/L', refLow: 13, refHigh: 35, flag: 'high' },
                    { name: '总胆红素', shortName: 'TBIL', value: 36, unit: 'μmol/L', refHigh: 21, flag: 'high' },
                ],
            },
        ],
        imagings: [
            {
                type: '床旁胸片', site: '胸部',
                examinedAt: '2026-05-18T03:45:00Z',
                finding: '双肺纹理增多紊乱，双肺门蝶翼状阴影，双肺中下野斑片影，心影增大（CTR 0.62）',
                conclusion: '急性肺水肿，心影明显增大',
            },
            {
                type: '心脏超声 UCG（床旁）', site: '心脏',
                examinedAt: '2026-05-18T06:00:00Z',
                finding: '全心扩大，左室舒张末径 68 mm，LVEF 25%，二尖瓣中度反流，三尖瓣轻度反流，估测肺动脉压 48 mmHg',
                conclusion: '扩张型心肌病，左心收缩功能重度减低（LVEF 25%），中度肺动脉高压',
            },
        ],
        progressNotes: [
            {
                date: '2026-05-18', type: '首次病程',
                note: '中年男性，扩心病基础上急性失代偿。BNP 4862，LVEF 25%，呼吸衰竭、休克前期。' +
                    '当前血管活性药 + 利尿剂 + 重组 BNP 联合治疗。已联系 IABP 备机。' +
                    '感染科会诊排查感染诱因。',
                by: '周大夫 / 住院医师',
            },
            {
                date: '2026-05-18', type: '抢救记录',
                note: '03:30 入院即抢救：BiPAP 无创通气、深静脉穿刺、动脉置管、留置尿管。' +
                    '04:00 BP 升至 105/68 mmHg，SpO2 升至 94%。06:00 利尿 800 mL，气促缓解。',
                by: '陈大夫 / 主治医师',
            },
        ],
        intakeOutput: [
            { date: '2026-05-18', intake: 1850, output: 2680, urine: 2480 },
        ],
        riskLevel: 'high',
        aiAlerts: 3,
        tags: ['新入院', '24h 内', '心衰 IV', 'LVEF↓'],
        heightCm: 175, weightKg: 88, bmi: 28.7, egfr: 48,
    },
    // ─────────────────────────────────────────────────────────────
    // 4) 钱某某 — 冠心病 PCI 术后（普通 / 心内）
    // ─────────────────────────────────────────────────────────────
    {
        id: 1004,
        mrn: '100012348',
        hzNo: 'HZ2026-100348',
        name: '钱某某',
        gender: 'male',
        age: 65,
        ageUnit: 'year',
        birthDate: '1960-12-08',
        phone: '139****1156',
        emergencyContact: { name: '钱某', relation: '儿子', phone: '137****8801' },
        insuranceType: '职工医保',
        admissionRoute: '门诊',
        bedNo: '04-05',
        deptName: '心血管内科',
        attendingPhysician: '李大夫',
        resident: '吴大夫',
        admittedAt: '2026-05-10T14:00:00Z',
        lengthOfStayDays: 8,
        vitals: {
            heightCm: 170, weightKg: 72, bmi: 24.9,
            t: 36.5, p: 72, r: 18, bpSys: 128, bpDia: 78, spo2: 98,
        },
        chiefComplaint: '反复劳力性胸闷 2 年，加重 1 周',
        presentIllness: '患者 2 年前开始活动后胸闷，休息后缓解，未规律治疗。1 周前症状加重，登 2 层楼即出现胸闷。' +
            '门诊冠脉 CTA 示前降支中段重度狭窄，收入院行冠脉造影 + PCI。' +
            '入院后行 PCI 术，前降支中段植入药物涂层支架 1 枚，术后症状缓解。',
        pastHistory: [
            '高血压病 12 年',
            '高脂血症 6 年',
            '陈旧性脑梗死（2019 年，无后遗症）',
        ],
        surgicalHistory: ['2026-05-11 经皮冠脉介入治疗（PCI）'],
        bloodTransfusion: '无',
        familyHistory: '否认家族遗传病史',
        socialHistory: {
            smoking: '已戒烟 2 年（戒烟前 15 支/日 × 30 年）',
            drinking: '偶饮',
            occupation: '退休工人',
            birthPlace: '辽宁沈阳',
        },
        marriageHistory: '已婚已育',
        allergyDetails: [],
        allergies: [],
        admissionDiagnoses: [
            { code: 'I25.103', name: '不稳定型心绞痛', primary: true },
            { code: 'I10.x00', name: '高血压病 2 级' },
            { code: 'E78.500', name: '高脂血症' },
            { code: 'I69.300', name: '陈旧性脑梗死' },
        ],
        currentDiagnoses: [
            { code: 'I25.103', name: '冠心病 PCI 术后', primary: true },
            { code: 'Z95.500', name: '冠脉支架植入状态' },
            { code: 'I10.x00', name: '高血压病 2 级' },
        ],
        primaryDiagnosis: '冠心病 PCI 术后',
        surgeries: [
            {
                name: '经皮冠状动脉介入治疗（PCI）',
                performedAt: '2026-05-11T10:00:00Z',
                surgeon: '李大夫 / 介入团队',
                anesthesia: '局部麻醉',
                findings: '前降支中段 90% 狭窄，植入药物涂层支架 1 枚（3.0 × 18 mm），术后 TIMI 3 级',
            },
        ],
        medications: [
            {
                id: 1, drug: '阿司匹林肠溶片', spec: '100mg', dose: '100mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-10T18:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '抗血小板（双抗一线）', isAnticoagulant: true,
            },
            {
                id: 2, drug: '氯吡格雷片', spec: '75mg', dose: '75mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-10T18:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '抗血小板（双抗二线，术前负荷 300mg）', isAnticoagulant: true,
            },
            {
                id: 3, drug: '瑞舒伐他汀钙片', spec: '10mg', dose: '10mg', freq: 'qn', route: 'po',
                startedAt: '2026-05-10T18:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '调脂、稳定斑块',
            },
            {
                id: 4, drug: '美托洛尔缓释片', spec: '47.5mg', dose: '47.5mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-10T18:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '控制心率、二级预防',
            },
            {
                id: 5, drug: '雷贝拉唑钠肠溶胶囊', spec: '10mg', dose: '10mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-10T18:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '双抗期间胃黏膜保护',
            },
        ],
        labResults: [
            {
                panel: '血常规', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '白细胞计数', shortName: 'WBC', value: 6.5, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, flag: 'normal' },
                    { name: '血红蛋白', shortName: 'Hb', value: 142, unit: 'g/L', refLow: 130, refHigh: 175, flag: 'normal' },
                    { name: '血小板', shortName: 'PLT', value: 232, unit: '×10⁹/L', refLow: 125, refHigh: 350, flag: 'normal' },
                ],
            },
            {
                panel: '肾功能', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '肌酐', shortName: 'CR', value: 88, unit: 'μmol/L', refLow: 57, refHigh: 111, flag: 'normal' },
                    { name: '肾小球滤过率', shortName: 'eGFR', value: 86, unit: 'mL/min/1.73m²', refLow: 90, flag: 'low' },
                ],
            },
            {
                panel: '血脂', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '总胆固醇', shortName: 'TC', value: 4.2, unit: 'mmol/L', refHigh: 5.18, flag: 'normal' },
                    { name: '低密度脂蛋白', shortName: 'LDL-C', value: 2.1, unit: 'mmol/L', refHigh: 3.37, flag: 'normal' },
                ],
            },
            {
                panel: '心肌损伤标志物', measuredAt: '2026-05-12T06:30:00Z',
                items: [
                    { name: '肌钙蛋白 I', shortName: 'cTnI', value: 0.02, unit: 'ng/mL', refHigh: 0.04, flag: 'normal' },
                    { name: 'B 型钠尿肽', shortName: 'BNP', value: 86, unit: 'pg/mL', refHigh: 100, flag: 'normal' },
                ],
            },
        ],
        imagings: [
            {
                type: '冠脉造影 + PCI', site: '心脏',
                examinedAt: '2026-05-11T10:00:00Z',
                finding: '左主干无狭窄；前降支近段斑块、中段 90% 狭窄；回旋支无明显狭窄；右冠 40% 狭窄',
                conclusion: '冠心病三支病变，前降支中段植入支架 1 枚，术后 TIMI 3 级',
            },
        ],
        progressNotes: [
            {
                date: '2026-05-17', type: '日常病程',
                note: '术后第 6 天，患者无胸闷、胸痛，活动耐力恢复。计划明日出院，门诊随访。',
                by: '吴大夫 / 住院医师',
            },
            {
                date: '2026-05-11', type: '日常病程',
                note: 'PCI 术后第 1 天，穿刺点无渗血血肿，足背动脉搏动良好。继续双抗 + 他汀治疗。',
                by: '吴大夫 / 住院医师',
            },
        ],
        riskLevel: 'normal',
        aiAlerts: 0,
        tags: ['稳定期', 'PCI 术后', '双抗'],
        heightCm: 170, weightKg: 72, bmi: 24.9,
    },
    // ─────────────────────────────────────────────────────────────
    // 5) 孙某某 — 不稳定心绞痛（低危 / 心内）
    // ─────────────────────────────────────────────────────────────
    {
        id: 1005,
        mrn: '100012349',
        hzNo: 'HZ2026-100349',
        name: '孙某某',
        gender: 'female',
        age: 78,
        ageUnit: 'year',
        birthDate: '1947-04-29',
        phone: '136****2241',
        emergencyContact: { name: '孙某', relation: '儿子', phone: '139****6602' },
        insuranceType: '居民医保',
        admissionRoute: '门诊',
        bedNo: '02-09',
        deptName: '心血管内科',
        attendingPhysician: '刘大夫',
        resident: '陈大夫',
        admittedAt: '2026-05-13T16:30:00Z',
        lengthOfStayDays: 5,
        vitals: {
            heightCm: 156, weightKg: 54, bmi: 22.2,
            t: 36.6, p: 78, r: 18, bpSys: 142, bpDia: 82, spo2: 97,
        },
        chiefComplaint: '反复胸闷 1 月，加重 5 天',
        presentIllness: '患者 1 月前活动后开始出现胸闷，持续约 5-10 分钟，休息后可缓解，未予重视。' +
            '5 天前症状加重，发作频次增多，静息状态下亦有发作，含服硝酸甘油后缓解。' +
            '门诊心电图示 V3-V5 ST 段压低，cTnI 阴性，诊断「不稳定型心绞痛」收入院。',
        pastHistory: [
            '高血压病 20 年',
            '骨质疏松症 8 年',
            '腰椎间盘突出 5 年',
            '老年性白内障术后（2022 年双眼）',
        ],
        surgicalHistory: ['2022-06 双眼白内障超声乳化 + 人工晶体植入术'],
        bloodTransfusion: '无',
        familyHistory: '父亲冠心病史',
        socialHistory: {
            smoking: '否认',
            drinking: '否认',
            occupation: '退休家庭主妇',
            birthPlace: '河南郑州',
        },
        marriageHistory: '已婚已育，配偶健在',
        allergyDetails: [],
        allergies: [],
        admissionDiagnoses: [
            { code: 'I20.000', name: '不稳定型心绞痛', primary: true },
            { code: 'I10.x00', name: '高血压病 2 级' },
            { code: 'M81.900', name: '骨质疏松症' },
        ],
        currentDiagnoses: [
            { code: 'I20.000', name: '不稳定型心绞痛', primary: true },
            { code: 'I10.x00', name: '高血压病 2 级' },
        ],
        primaryDiagnosis: '不稳定心绞痛',
        medications: [
            {
                id: 1, drug: '阿司匹林肠溶片', spec: '100mg', dose: '100mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-13T17:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '抗血小板', isAnticoagulant: true,
            },
            {
                id: 2, drug: '依诺肝素钠注射液', spec: '4000IU/支', dose: '4000IU', freq: 'q12h', route: 'sc',
                startedAt: '2026-05-13T18:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '抗凝（UA 标准治疗）', isAnticoagulant: true, isHighRisk: true,
                aiFlag: 'low', aiNote: '高龄患者已按 0.75 倍剂量调整',
            },
            {
                id: 3, drug: '美托洛尔片', spec: '25mg', dose: '12.5mg', freq: 'bid', route: 'po',
                startedAt: '2026-05-13T17:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '降低心肌耗氧',
            },
            {
                id: 4, drug: '单硝酸异山梨酯缓释片', spec: '50mg', dose: '50mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-13T17:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '扩冠预防心绞痛',
            },
            {
                id: 5, drug: '瑞舒伐他汀钙片', spec: '10mg', dose: '5mg', freq: 'qn', route: 'po',
                startedAt: '2026-05-13T17:00:00Z', type: 'long_term', prescriber: '刘大夫',
                purpose: '调脂稳定斑块（高龄起始小剂量）',
            },
        ],
        labResults: [
            {
                panel: '血常规', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '白细胞计数', shortName: 'WBC', value: 5.8, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, flag: 'normal' },
                    { name: '血红蛋白', shortName: 'Hb', value: 110, unit: 'g/L', refLow: 115, refHigh: 150, flag: 'low' },
                    { name: '血小板', shortName: 'PLT', value: 198, unit: '×10⁹/L', refLow: 125, refHigh: 350, flag: 'normal' },
                ],
            },
            {
                panel: '心肌损伤标志物', measuredAt: '2026-05-13T18:00:00Z',
                items: [
                    { name: '肌钙蛋白 I', shortName: 'cTnI', value: 0.02, unit: 'ng/mL', refHigh: 0.04, flag: 'normal' },
                    { name: '肌酸激酶同工酶', shortName: 'CK-MB', value: 18, unit: 'U/L', refHigh: 25, flag: 'normal' },
                ],
            },
            {
                panel: '肾功能', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '肌酐', shortName: 'CR', value: 78, unit: 'μmol/L', refLow: 41, refHigh: 73, flag: 'high' },
                    { name: '肾小球滤过率', shortName: 'eGFR', value: 62, unit: 'mL/min/1.73m²', refLow: 90, flag: 'low' },
                ],
            },
            {
                panel: '血脂', measuredAt: '2026-05-14T06:30:00Z',
                items: [
                    { name: '总胆固醇', shortName: 'TC', value: 5.6, unit: 'mmol/L', refHigh: 5.18, flag: 'high' },
                    { name: '低密度脂蛋白', shortName: 'LDL-C', value: 3.5, unit: 'mmol/L', refHigh: 3.37, flag: 'high' },
                ],
            },
        ],
        imagings: [
            {
                type: '心电图 ECG', site: '12 导联',
                examinedAt: '2026-05-13T17:00:00Z',
                finding: '窦性心律，HR 78 bpm，V3-V5 ST 段压低 0.05-0.1 mV',
                conclusion: '考虑心肌缺血',
            },
            {
                type: '心脏超声 UCG', site: '心脏',
                examinedAt: '2026-05-15T10:00:00Z',
                finding: 'LVEF 62%，左室壁厚度正常，瓣膜未见明显异常',
                conclusion: '心脏结构未见明显异常',
            },
        ],
        progressNotes: [
            {
                date: '2026-05-17', type: '日常病程',
                note: '住院期间无再发胸闷、胸痛。规范抗心绞痛治疗中。患者及家属暂不接受冠脉造影，' +
                    '商定保守治疗，门诊随访。',
                by: '陈大夫 / 住院医师',
            },
        ],
        riskLevel: 'low',
        aiAlerts: 1,
        tags: ['高龄', '保守治疗'],
        heightCm: 156, weightKg: 54, bmi: 22.2, egfr: 62,
    },
    // ─────────────────────────────────────────────────────────────
    // 6) 周某某 — 心力衰竭（普通 / 心内）
    // ─────────────────────────────────────────────────────────────
    {
        id: 1006,
        mrn: '100012350',
        hzNo: 'HZ2026-100350',
        name: '周某某',
        gender: 'male',
        age: 60,
        ageUnit: 'year',
        birthDate: '1965-08-18',
        phone: '138****4493',
        emergencyContact: { name: '周某', relation: '配偶', phone: '136****7721' },
        insuranceType: '职工医保',
        admissionRoute: '门诊',
        bedNo: '05-11',
        deptName: '心血管内科',
        attendingPhysician: '王大夫',
        resident: '张大夫',
        admittedAt: '2026-05-11T09:00:00Z',
        lengthOfStayDays: 7,
        vitals: {
            heightCm: 168, weightKg: 78, bmi: 27.6,
            t: 36.5, p: 86, r: 20, bpSys: 118, bpDia: 72, spo2: 96,
        },
        chiefComplaint: '活动后气促 6 月，加重伴双下肢水肿 2 周',
        presentIllness: '患者 6 月前开始上 2 层楼即气促，伴乏力。2 周前症状加重，夜间偶有阵发性呼吸困难，' +
            '伴双下肢凹陷性水肿，体重增加约 4 kg。门诊查 NT-proBNP 2856 pg/mL，' +
            '超声示 LVEF 38%，诊断「慢性心力衰竭急性加重」收入院。',
        pastHistory: [
            '高血压病 10 年',
            '2 型糖尿病 6 年',
            '慢性心力衰竭 1 年',
        ],
        surgicalHistory: [],
        bloodTransfusion: '无',
        familyHistory: '父亲糖尿病史',
        socialHistory: {
            smoking: '吸烟 25 年，10 支/日',
            drinking: '否认',
            occupation: '退休职员',
            birthPlace: '安徽合肥',
        },
        marriageHistory: '已婚已育',
        allergyDetails: [],
        allergies: [],
        admissionDiagnoses: [
            { code: 'I50.901', name: '慢性心力衰竭急性加重（NYHA III 级）', primary: true },
            { code: 'I10.x00', name: '高血压病 2 级' },
            { code: 'E11.900', name: '2 型糖尿病' },
        ],
        currentDiagnoses: [
            { code: 'I50.901', name: '慢性心力衰竭 NYHA II 级', primary: true },
            { code: 'I10.x00', name: '高血压病 2 级' },
            { code: 'E11.900', name: '2 型糖尿病' },
        ],
        primaryDiagnosis: '心力衰竭',
        medications: [
            {
                id: 1, drug: '沙库巴曲缬沙坦钠片', spec: '100mg', dose: '50mg', freq: 'bid', route: 'po',
                startedAt: '2026-05-11T10:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: 'ARNI（心衰一线，起始小剂量）',
            },
            {
                id: 2, drug: '螺内酯片', spec: '20mg', dose: '20mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-11T10:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: '醛固酮拮抗剂（心衰一线）',
            },
            {
                id: 3, drug: '呋塞米片', spec: '20mg', dose: '20mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-11T10:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: '利尿减容',
            },
            {
                id: 4, drug: '比索洛尔片', spec: '5mg', dose: '2.5mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-12T10:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: 'β受体阻滞剂（心衰一线，从小剂量起）',
            },
            {
                id: 5, drug: '达格列净片', spec: '10mg', dose: '10mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-12T10:00:00Z', type: 'long_term', prescriber: '王大夫',
                purpose: 'SGLT2 抑制剂（心衰一线 + 降糖）',
            },
        ],
        labResults: [
            {
                panel: '心衰标志物', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: 'N 末端 B 型钠尿肽前体', shortName: 'NT-proBNP', value: 986, unit: 'pg/mL', refHigh: 300, flag: 'high' },
                ],
            },
            {
                panel: '肾功能', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '尿素氮', shortName: 'BUN', value: 7.2, unit: 'mmol/L', refLow: 3.1, refHigh: 8.0, flag: 'normal' },
                    { name: '肌酐', shortName: 'CR', value: 102, unit: 'μmol/L', refLow: 57, refHigh: 111, flag: 'normal' },
                    { name: '肾小球滤过率', shortName: 'eGFR', value: 72, unit: 'mL/min/1.73m²', refLow: 90, flag: 'low' },
                ],
            },
            {
                panel: '电解质', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '血钾', shortName: 'K+', value: 4.6, unit: 'mmol/L', refLow: 3.5, refHigh: 5.5, flag: 'normal' },
                    { name: '血钠', shortName: 'Na+', value: 138, unit: 'mmol/L', refLow: 136, refHigh: 145, flag: 'normal' },
                ],
            },
            {
                panel: '糖化血红蛋白', measuredAt: '2026-05-12T06:30:00Z',
                items: [
                    { name: '糖化血红蛋白', shortName: 'HbA1c', value: 7.2, unit: '%', refHigh: 6.5, flag: 'high' },
                ],
            },
        ],
        imagings: [
            {
                type: '心脏超声 UCG', site: '心脏',
                examinedAt: '2026-05-12T10:00:00Z',
                finding: '左室扩大，舒张末径 58 mm，LVEF 38%，二尖瓣轻中度反流，左房 40 mm',
                conclusion: '左室收缩功能减低（LVEF 38%），符合 HFrEF',
            },
        ],
        progressNotes: [
            {
                date: '2026-05-17', type: '日常病程',
                note: 'ARNI + β受体阻滞剂 + 醛固酮拮抗剂 + SGLT2i 四联治疗中，体重下降 3 kg，' +
                    '下肢水肿明显消退。NT-proBNP 从 2856 降至 986。出院前完善心脏康复教育。',
                by: '张大夫 / 住院医师',
            },
        ],
        riskLevel: 'normal',
        aiAlerts: 0,
        tags: ['HFrEF', '四联治疗'],
        heightCm: 168, weightKg: 78, bmi: 27.6,
    },
    // ─────────────────────────────────────────────────────────────
    // 7) 吴某某 — 冠心病（低危 / 心内）
    // ─────────────────────────────────────────────────────────────
    {
        id: 1007,
        mrn: '100012351',
        hzNo: 'HZ2026-100351',
        name: '吴某某',
        gender: 'female',
        age: 70,
        ageUnit: 'year',
        birthDate: '1955-02-14',
        phone: '139****5589',
        emergencyContact: { name: '吴某', relation: '配偶', phone: '138****3321' },
        insuranceType: '居民医保',
        admissionRoute: '门诊',
        bedNo: '03-15',
        deptName: '心血管内科',
        attendingPhysician: '陈大夫',
        resident: '周大夫',
        admittedAt: '2026-05-09T11:00:00Z',
        lengthOfStayDays: 9,
        vitals: {
            heightCm: 160, weightKg: 65, bmi: 25.4,
            t: 36.7, p: 74, r: 18, bpSys: 134, bpDia: 80, spo2: 98,
        },
        chiefComplaint: '反复胸闷 3 年，加重 10 天',
        presentIllness: '患者 3 年前出现劳力性胸闷，外院诊断「冠心病、稳定型心绞痛」，长期服药控制可。' +
            '10 天前胸闷发作较前频繁，活动量减少。门诊冠脉 CTA 示左前降支 50%、回旋支 70% 狭窄，' +
            '收入院进一步治疗。',
        pastHistory: [
            '冠心病 3 年',
            '高血压病 18 年',
            '高脂血症 10 年',
            '腔隙性脑梗死（2021 年，无后遗症）',
        ],
        surgicalHistory: ['2008 年阑尾切除术（外院）'],
        bloodTransfusion: '无',
        familyHistory: '哥哥冠心病 PCI 术后',
        socialHistory: {
            smoking: '否认',
            drinking: '否认',
            occupation: '退休工人',
            birthPlace: '江苏南京',
        },
        marriageHistory: '已婚已育',
        allergyDetails: [
            { substance: '海鲜', reaction: '皮疹', severity: 'mild' },
        ],
        allergies: ['海鲜'],
        admissionDiagnoses: [
            { code: 'I25.103', name: '冠心病、稳定型心绞痛', primary: true },
            { code: 'I10.x00', name: '高血压病 2 级' },
            { code: 'E78.500', name: '高脂血症' },
            { code: 'I69.300', name: '腔隙性脑梗死后' },
        ],
        currentDiagnoses: [
            { code: 'I25.103', name: '冠心病、稳定型心绞痛', primary: true },
            { code: 'I10.x00', name: '高血压病 2 级' },
        ],
        primaryDiagnosis: '冠心病',
        medications: [
            {
                id: 1, drug: '阿司匹林肠溶片', spec: '100mg', dose: '100mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-09T12:00:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '抗血小板（脑梗 + 冠心病二级预防）', isAnticoagulant: true,
                aiFlag: 'low', aiNote: '老年女性，监测消化道出血',
            },
            {
                id: 2, drug: '阿托伐他汀钙片', spec: '20mg', dose: '20mg', freq: 'qn', route: 'po',
                startedAt: '2026-05-09T12:00:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '调脂稳定斑块',
            },
            {
                id: 3, drug: '美托洛尔缓释片', spec: '47.5mg', dose: '23.75mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-09T12:00:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '控制心率、二级预防',
            },
            {
                id: 4, drug: '硝酸异山梨酯片', spec: '5mg', dose: '5mg', freq: 'prn', route: 'sl',
                startedAt: '2026-05-09T12:00:00Z', type: 'temp', prescriber: '陈大夫',
                purpose: '心绞痛发作时含服',
            },
            {
                id: 5, drug: '苯磺酸氨氯地平片', spec: '5mg', dose: '5mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-09T12:00:00Z', type: 'long_term', prescriber: '陈大夫',
                purpose: '降压',
            },
        ],
        labResults: [
            {
                panel: '血常规', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '白细胞计数', shortName: 'WBC', value: 6.0, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, flag: 'normal' },
                    { name: '血红蛋白', shortName: 'Hb', value: 124, unit: 'g/L', refLow: 115, refHigh: 150, flag: 'normal' },
                ],
            },
            {
                panel: '心肌损伤标志物', measuredAt: '2026-05-10T06:30:00Z',
                items: [
                    { name: '肌钙蛋白 I', shortName: 'cTnI', value: 0.01, unit: 'ng/mL', refHigh: 0.04, flag: 'normal' },
                ],
            },
            {
                panel: '肾功能', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '肌酐', shortName: 'CR', value: 72, unit: 'μmol/L', refLow: 41, refHigh: 73, flag: 'normal' },
                    { name: '肾小球滤过率', shortName: 'eGFR', value: 68, unit: 'mL/min/1.73m²', refLow: 90, flag: 'low' },
                ],
            },
            {
                panel: '血脂', measuredAt: '2026-05-12T06:30:00Z',
                items: [
                    { name: '总胆固醇', shortName: 'TC', value: 4.8, unit: 'mmol/L', refHigh: 5.18, flag: 'normal' },
                    { name: '低密度脂蛋白', shortName: 'LDL-C', value: 2.6, unit: 'mmol/L', refHigh: 3.37, flag: 'normal' },
                ],
            },
        ],
        imagings: [
            {
                type: '冠脉 CTA', site: '冠脉',
                examinedAt: '2026-05-08T10:00:00Z',
                finding: '左主干无狭窄，左前降支近段斑块、中段 50% 狭窄；回旋支中段 70% 狭窄；右冠未见明显狭窄',
                conclusion: '冠脉粥样硬化，左前降支轻度、回旋支中度狭窄',
            },
        ],
        progressNotes: [
            {
                date: '2026-05-17', type: '日常病程',
                note: '住院期间胸闷发作 1 次，含服硝酸异山梨酯后缓解。优化药物治疗，' +
                    '与患者沟通后暂不考虑 PCI，门诊定期随访。',
                by: '周大夫 / 住院医师',
            },
        ],
        riskLevel: 'low',
        aiAlerts: 2,
        tags: ['抗凝监护', '保守治疗'],
        heightCm: 160, weightKg: 65, bmi: 25.4,
    },
    // ─────────────────────────────────────────────────────────────
    // 8) 郑某某 — NSTEMI（中危 / 心内）
    // ─────────────────────────────────────────────────────────────
    {
        id: 1008,
        mrn: '100012352',
        hzNo: 'HZ2026-100352',
        name: '郑某某',
        gender: 'male',
        age: 62,
        ageUnit: 'year',
        birthDate: '1963-10-30',
        phone: '137****6614',
        emergencyContact: { name: '郑某', relation: '配偶', phone: '139****8842' },
        insuranceType: '职工医保',
        admissionRoute: '急诊',
        bedNo: '04-18',
        deptName: '心血管内科',
        attendingPhysician: '李大夫',
        resident: '吴大夫',
        admittedAt: '2026-05-14T20:00:00Z',
        lengthOfStayDays: 4,
        vitals: {
            heightCm: 173, weightKg: 80, bmi: 26.7,
            t: 36.6, p: 88, r: 19, bpSys: 142, bpDia: 86, spo2: 96,
        },
        chiefComplaint: '胸痛 6 小时',
        presentIllness: '患者 6 小时前晚饭后突发胸骨后压榨样疼痛，伴左肩部放射、出汗，自行含服硝酸甘油后' +
            '部分缓解。来院急诊查心电图示 II、III、aVF 导联 ST 段压低 0.1 mV、T 波倒置，' +
            'cTnI 1.6 ng/mL，诊断「急性非 ST 段抬高型心肌梗死」收入心内科。',
        pastHistory: [
            '高血压病 8 年',
            '高脂血症 5 年',
            '脂肪肝 5 年',
        ],
        surgicalHistory: [],
        bloodTransfusion: '无',
        familyHistory: '父亲 65 岁因脑梗死过世',
        socialHistory: {
            smoking: '吸烟 30 年，20 支/日',
            drinking: '社交饮酒',
            occupation: '中学教师',
            birthPlace: '湖南长沙',
        },
        marriageHistory: '已婚，育有 1 女',
        allergyDetails: [],
        allergies: [],
        admissionDiagnoses: [
            { code: 'I21.401', name: '急性非 ST 段抬高型心肌梗死', primary: true },
            { code: 'I10.x00', name: '高血压病 2 级' },
            { code: 'E78.500', name: '高脂血症' },
            { code: 'K76.000', name: '脂肪肝' },
        ],
        currentDiagnoses: [
            { code: 'I21.401', name: '急性非 ST 段抬高型心肌梗死', primary: true },
            { code: 'Z95.500', name: '冠脉支架植入状态' },
            { code: 'I10.x00', name: '高血压病 2 级' },
        ],
        primaryDiagnosis: 'NSTEMI',
        surgeries: [
            {
                name: '冠脉造影 + PCI',
                performedAt: '2026-05-15T10:00:00Z',
                surgeon: '李大夫 / 介入团队',
                anesthesia: '局部麻醉',
                findings: '右冠近段 95% 狭窄（罪犯血管），植入药物涂层支架 1 枚（3.5 × 22 mm）',
            },
        ],
        medications: [
            {
                id: 1, drug: '阿司匹林肠溶片', spec: '100mg', dose: '100mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-14T21:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '抗血小板（双抗一线）', isAnticoagulant: true,
            },
            {
                id: 2, drug: '替格瑞洛片', spec: '90mg', dose: '90mg', freq: 'bid', route: 'po',
                startedAt: '2026-05-14T21:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '抗血小板（双抗二线，负荷剂量 180mg）', isAnticoagulant: true, isHighRisk: true,
                aiFlag: 'medium', aiNote: 'PCI 术后建议双抗 12 个月',
            },
            {
                id: 3, drug: '依诺肝素钠注射液', spec: '4000IU/支', dose: '6000IU', freq: 'q12h', route: 'sc',
                startedAt: '2026-05-14T21:00:00Z', stoppedAt: '2026-05-16T09:00:00Z',
                type: 'long_term', prescriber: '李大夫',
                purpose: '术前抗凝', isAnticoagulant: true, isHighRisk: true,
            },
            {
                id: 4, drug: '阿托伐他汀钙片', spec: '20mg', dose: '40mg', freq: 'qn', route: 'po',
                startedAt: '2026-05-14T21:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '强化降脂稳定斑块',
            },
            {
                id: 5, drug: '美托洛尔缓释片', spec: '47.5mg', dose: '47.5mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-15T08:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '控制心率、降低心肌耗氧',
            },
            {
                id: 6, drug: '培哚普利片', spec: '4mg', dose: '4mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-16T08:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: 'ACEI（心肌梗死二级预防）',
            },
            {
                id: 7, drug: '泮托拉唑钠肠溶片', spec: '40mg', dose: '40mg', freq: 'qd', route: 'po',
                startedAt: '2026-05-14T21:00:00Z', type: 'long_term', prescriber: '李大夫',
                purpose: '双抗期间胃黏膜保护',
            },
        ],
        labResults: [
            {
                panel: '心肌损伤标志物', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '肌钙蛋白 I', shortName: 'cTnI', value: 0.42, unit: 'ng/mL', refHigh: 0.04, flag: 'high' },
                    { name: '肌酸激酶同工酶', shortName: 'CK-MB', value: 22, unit: 'U/L', refHigh: 25, flag: 'normal' },
                    { name: 'B 型钠尿肽', shortName: 'BNP', value: 186, unit: 'pg/mL', refHigh: 100, flag: 'high' },
                ],
            },
            {
                panel: '血常规', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '白细胞计数', shortName: 'WBC', value: 8.6, unit: '×10⁹/L', refLow: 3.5, refHigh: 9.5, flag: 'normal' },
                    { name: '血红蛋白', shortName: 'Hb', value: 138, unit: 'g/L', refLow: 130, refHigh: 175, flag: 'normal' },
                    { name: '血小板', shortName: 'PLT', value: 198, unit: '×10⁹/L', refLow: 125, refHigh: 350, flag: 'normal' },
                ],
            },
            {
                panel: '肾功能', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '肌酐', shortName: 'CR', value: 95, unit: 'μmol/L', refLow: 57, refHigh: 111, flag: 'normal' },
                    { name: '肾小球滤过率', shortName: 'eGFR', value: 78, unit: 'mL/min/1.73m²', refLow: 90, flag: 'low' },
                ],
            },
            {
                panel: '血脂', measuredAt: '2026-05-15T06:30:00Z',
                items: [
                    { name: '总胆固醇', shortName: 'TC', value: 5.8, unit: 'mmol/L', refHigh: 5.18, flag: 'high' },
                    { name: '低密度脂蛋白', shortName: 'LDL-C', value: 3.8, unit: 'mmol/L', refHigh: 3.37, flag: 'high' },
                    { name: '甘油三酯', shortName: 'TG', value: 2.1, unit: 'mmol/L', refHigh: 1.7, flag: 'high' },
                ],
            },
            {
                panel: '凝血功能', measuredAt: '2026-05-17T06:30:00Z',
                items: [
                    { name: '凝血酶原时间', shortName: 'PT', value: 12.5, unit: 's', refLow: 11, refHigh: 13.5, flag: 'normal' },
                    { name: '部分凝血活酶时间', shortName: 'APTT', value: 35.6, unit: 's', refLow: 24, refHigh: 36, flag: 'normal' },
                ],
            },
        ],
        imagings: [
            {
                type: '心电图 ECG', site: '12 导联',
                examinedAt: '2026-05-14T20:15:00Z',
                finding: '窦性心律，HR 88 bpm，II、III、aVF 导联 ST 段压低 0.1 mV，T 波倒置',
                conclusion: '下壁心肌缺血',
            },
            {
                type: '心脏超声 UCG', site: '心脏',
                examinedAt: '2026-05-16T10:00:00Z',
                finding: '下壁基底段室壁运动减低，LVEF 54%，左房左室大小正常',
                conclusion: '节段性室壁运动异常，左室收缩功能轻度减低',
            },
        ],
        progressNotes: [
            {
                date: '2026-05-17', type: '日常病程',
                note: 'PCI 术后第 2 天，患者无胸痛、胸闷。穿刺点无渗血。cTnI 逐步下降。' +
                    '继续双抗 + 强化他汀 + β受体阻滞剂 + ACEI。',
                by: '吴大夫 / 住院医师',
            },
            {
                date: '2026-05-14', type: '首次病程',
                note: '中年男性，急性 NSTEMI 诊断明确。GRACE 评分 122 分（中危）。' +
                    '已启动双抗 + 抗凝 + 他汀治疗，拟次日行冠脉造影 + 必要时 PCI。',
                by: '吴大夫 / 住院医师',
            },
        ],
        riskLevel: 'medium',
        aiAlerts: 1,
        tags: ['PCI 术后', '双抗'],
        heightCm: 173, weightKg: 80, bmi: 26.7,
    },
];
