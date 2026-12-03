import { PREVIEW_BANK } from './bank-profile.ts';
import type { CertId, Certificate, ExamBlueprint } from './types';
const CERTS: Certificate[] = [
  {
    id: 'ccaf',
    code: 'CCAR-F',
    name: 'Claude Certified Architect',
    sub: 'Foundations',
    accent: '#6d28d9',
    desc: 'cert.ccaf.description',
  },
  {
    id: 'ccao',
    code: 'CCAO-F',
    name: 'Claude Certified Associate',
    sub: 'Foundations',
    accent: '#334155',
    desc: 'cert.ccao.description',
  },
  {
    id: 'ccdf',
    code: 'CCDV-F',
    name: 'Claude Certified Developer',
    sub: 'Foundations',
    accent: '#a21caf',
    desc: 'cert.ccdf.description',
  },
  {
    id: 'ccap',
    code: 'CCAR-P',
    name: 'Claude Certified Architect',
    sub: 'Professional',
    accent: '#1d4ed8',
    desc: 'cert.ccap.description',
  },
  ...(PREVIEW_BANK
    ? [
        {
          id: 'synthetic' as const,
          code: 'TEST',
          name: 'Synthetic Test Bank',
          sub: 'Preview only',
          accent: '#0f766e',
          desc: 'cert.synthetic.description',
        },
      ]
    : []),
];

// Exam Guide v1.1 (November 2026); only the blueprint effective BEFORE 2026-12-07.
const BLUEPRINTS: Record<CertId, ExamBlueprint> = {
  synthetic: {
    items: 30,
    source: '',
    domains: Array.from({ length: 6 }, (_, i) => ({
      id: 'd' + (i + 1),
      labelKey: 'domain.synthetic.d' + (i + 1),
      weight: i < 4 ? 17 : 16,
    })),
  },
  ccaf: {
    items: 60,
    source:
      'https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946250/Claude_Certified_Architect_-_Foundations_Exam_Guide.pdf',
    domains: [
      {
        id: 'd1',
        labelKey: 'domain.ccaf.d1',
        weight: 27,
      },
      {
        id: 'd2',
        labelKey: 'domain.ccaf.d2',
        weight: 18,
      },
      {
        id: 'd3',
        labelKey: 'domain.ccaf.d3',
        weight: 20,
      },
      {
        id: 'd4',
        labelKey: 'domain.ccaf.d4',
        weight: 20,
      },
      {
        id: 'd5',
        labelKey: 'domain.ccaf.d5',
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
        labelKey: 'domain.ccao.d1',
        weight: 14,
      },
      {
        id: 'd2',
        labelKey: 'domain.ccao.d2',
        weight: 21,
      },
      {
        id: 'd3',
        labelKey: 'domain.ccao.d3',
        weight: 12,
      },
      {
        id: 'd4',
        labelKey: 'domain.ccao.d4',
        weight: 16,
      },
      {
        id: 'd5',
        labelKey: 'domain.ccao.d5',
        weight: 12,
      },
      {
        id: 'd6',
        labelKey: 'domain.ccao.d6',
        weight: 15,
      },
      {
        id: 'd7',
        labelKey: 'domain.ccao.d7',
        weight: 10,
      },
    ],
  },
  ccdf: {
    items: 53,
    source:
      'https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946716/Claude_Certified_Developer_-_Foundations_Exam_Guide.pdf',
    domains: [
      { id: 'd1', labelKey: 'domain.ccdf.d1', weight: 14.7 },
      {
        id: 'd2',
        labelKey: 'domain.ccdf.d2',
        weight: 33.1,
      },
      { id: 'd3', labelKey: 'domain.ccdf.d3', weight: 3.1 },
      {
        id: 'd4',
        labelKey: 'domain.ccdf.d4',
        weight: 2.6,
      },
      {
        id: 'd5',
        labelKey: 'domain.ccdf.d5',
        weight: 16.8,
      },
      {
        id: 'd6',
        labelKey: 'domain.ccdf.d6',
        weight: 11,
      },
      { id: 'd7', labelKey: 'domain.ccdf.d7', weight: 8.1 },
      { id: 'd8', labelKey: 'domain.ccdf.d8', weight: 10.6 },
    ],
  },
  ccap: {
    items: 63,
    source:
      'https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946331/Claude_Certified_Architect_-_Professional_Exam_Guide.pdf',
    domains: [
      {
        id: 'd1',
        labelKey: 'domain.ccap.d1',
        weight: 17,
      },
      {
        id: 'd2',
        labelKey: 'domain.ccap.d2',
        weight: 13,
      },
      {
        id: 'd3',
        labelKey: 'domain.ccap.d3',
        weight: 19,
      },
      {
        id: 'd4',
        labelKey: 'domain.ccap.d4',
        weight: 16,
      },
      {
        id: 'd5',
        labelKey: 'domain.ccap.d5',
        weight: 14,
      },
      {
        id: 'd6',
        labelKey: 'domain.ccap.d6',
        weight: 14,
      },
      {
        id: 'd7',
        labelKey: 'domain.ccap.d7',
        weight: 7,
      },
    ],
  },
};

const domainLabel = (cert: CertId, id?: string) =>
  BLUEPRINTS[cert].domains.find((d) => d.id === id);

const certById = (id: string) => CERTS.find((c) => c.id === id);

export { CERTS, BLUEPRINTS, domainLabel, certById };
