import type { CertId, Certificate, ExamBlueprint } from './types';
const CERTS: Certificate[] = [
  {
    id: 'ccaf',
    code: 'CCAR-F',
    name: 'Claude Certified Architect',
    sub: 'Foundations',
    accent: '#7c3aed',
    desc: 'Kiến trúc, thiết kế hệ thống và các pattern xây dựng giải pháp với Claude.',
  },
  {
    id: 'ccao',
    code: 'CCAO-F',
    name: 'Claude Certified Associate',
    sub: 'Foundations',
    accent: '#0d9488',
    desc: 'Kiến thức nền tảng về Claude, cách dùng hiệu quả và các khái niệm cốt lõi.',
  },
  {
    id: 'ccdf',
    code: 'CCDV-F',
    name: 'Claude Certified Developer',
    sub: 'Foundations',
    accent: '#ea580c',
    desc: 'Phát triển ứng dụng, agent và workflow tích hợp Claude.',
  },
  {
    id: 'ccap',
    code: 'CCAR-P',
    name: 'Claude Certified Architect',
    sub: 'Professional',
    accent: '#2563eb',
    desc: 'Bộ đề luyện tập Professional từ file nguồn; chưa xác minh blueprint và đáp án.',
  },
];

// Exam Guide v1.1 (November 2026); only the blueprint effective BEFORE 2026-12-07.
const BLUEPRINTS: Record<CertId, ExamBlueprint> = {
  ccaf: {
    items: 60,
    source:
      'https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946250/Claude_Certified_Architect_-_Foundations_Exam_Guide.pdf',
    domains: [
      {
        id: 'd1',
        en: 'Agentic Architecture & Orchestration',
        vi: 'Kiến trúc agent và điều phối',
        weight: 27,
      },
      {
        id: 'd2',
        en: 'Tool Design & MCP Integration',
        vi: 'Thiết kế công cụ và tích hợp MCP',
        weight: 18,
      },
      {
        id: 'd3',
        en: 'Claude Code Configuration & Workflows',
        vi: 'Cấu hình Claude Code và quy trình',
        weight: 20,
      },
      {
        id: 'd4',
        en: 'Prompt Engineering & Structured Output',
        vi: 'Thiết kế prompt và đầu ra có cấu trúc',
        weight: 20,
      },
      {
        id: 'd5',
        en: 'Context Management & Reliability',
        vi: 'Quản lý ngữ cảnh và độ tin cậy',
        weight: 15,
      },
    ],
  },
  ccao: {
    items: 60,
    source:
      'https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946524/Claude_Certified_Associate_-_Foundations_Exam_Guide.pdf',
    domains: [
      {
        id: 'd1',
        en: 'Prompting and Task Execution',
        vi: 'Viết prompt và thực hiện nhiệm vụ',
        weight: 14,
      },
      {
        id: 'd2',
        en: 'Output Evaluation and Validation',
        vi: 'Đánh giá và kiểm chứng đầu ra',
        weight: 21,
      },
      {
        id: 'd3',
        en: 'Product and Model Selection',
        vi: 'Lựa chọn tính năng và mô hình',
        weight: 12,
      },
      {
        id: 'd4',
        en: 'Workflow Integration and Solution Design',
        vi: 'Tích hợp quy trình và thiết kế giải pháp',
        weight: 16,
      },
      {
        id: 'd5',
        en: 'Configuration and Knowledge Management',
        vi: 'Cấu hình và quản lý tri thức',
        weight: 12,
      },
      {
        id: 'd6',
        en: 'Governance, Risk, and Responsible Use',
        vi: 'Quản trị, rủi ro và sử dụng có trách nhiệm',
        weight: 15,
      },
      {
        id: 'd7',
        en: 'Troubleshooting and Optimization',
        vi: 'Khắc phục sự cố và tối ưu hóa',
        weight: 10,
      },
    ],
  },
  ccdf: {
    items: 53,
    source:
      'https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946716/Claude_Certified_Developer_-_Foundations_Exam_Guide.pdf',
    domains: [
      { id: 'd1', en: 'Agents and Workflows', vi: 'Agent và quy trình', weight: 14.7 },
      {
        id: 'd2',
        en: 'Applications and Integration',
        vi: 'Phát triển ứng dụng và tích hợp',
        weight: 33.1,
      },
      { id: 'd3', en: 'Claude Code', vi: 'Vận hành Claude Code', weight: 3.1 },
      {
        id: 'd4',
        en: 'Eval, Testing, and Debugging',
        vi: 'Đánh giá, kiểm thử và gỡ lỗi',
        weight: 2.6,
      },
      {
        id: 'd5',
        en: 'Model Selection and Optimization',
        vi: 'Lựa chọn mô hình và tối ưu hóa',
        weight: 16.8,
      },
      {
        id: 'd6',
        en: 'Prompt and Context Engineering',
        vi: 'Thiết kế prompt và ngữ cảnh',
        weight: 11,
      },
      { id: 'd7', en: 'Security and Safety', vi: 'Bảo mật và an toàn', weight: 8.1 },
      { id: 'd8', en: 'Tools and MCPs', vi: 'Công cụ và MCP', weight: 10.6 },
    ],
  },
  // Source practice sets, not official exam domains or weights.
  ccap: {
    items: 20,
    source: '',
    domains: [
      {
        id: 'd1',
        en: 'Practice Set 1',
        vi: 'Bộ đề số 1',
        weight: 17.7,
      },
      {
        id: 'd2',
        en: 'Practice Set 2',
        vi: 'Bộ đề số 2',
        weight: 17.7,
      },
      {
        id: 'd3',
        en: 'Practice Set 3',
        vi: 'Bộ đề số 3',
        weight: 17.7,
      },
      {
        id: 'd4',
        en: 'Practice Set 4',
        vi: 'Bộ đề số 4',
        weight: 17.7,
      },
      {
        id: 'd5',
        en: 'Practice Set 5',
        vi: 'Bộ đề số 5',
        weight: 17.7,
      },
      {
        id: 'd6',
        en: 'Practice Set 6',
        vi: 'Bộ đề số 6',
        weight: 11.5,
      },
    ],
  },
};

const domainLabel = (cert: CertId, id?: string) =>
  BLUEPRINTS[cert].domains.find((d) => d.id === id);

const certById = (id: string) => CERTS.find((c) => c.id === id);

export { CERTS, BLUEPRINTS, domainLabel, certById };
