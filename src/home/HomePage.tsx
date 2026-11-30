import { Link } from '@tanstack/react-router';
import type { CSSProperties } from 'react';
import { useStorageSnapshot } from '../core/useStorageSnapshot';
import { CERTS } from '../catalog/certificates.ts';
import { QUESTION_COUNTS } from '../catalog/question-bank';
import { KEY } from '../core/storage.ts';
import { Icon } from '../ui/Icon';
import { BackupPanel } from '../backup/BackupPanel';

type Progress = { checked?: Record<string, boolean>; order?: string[] };
const progressKeys = CERTS.map((cert) => KEY(cert.id, 'learn'));

export function HomePage() {
  const snapshots = useStorageSnapshot<Progress>(progressKeys);
  const progress = Object.fromEntries(CERTS.map((cert, i) => [cert.id, snapshots[i]]));
  return (
    <main className="home mx-auto max-w-[1100px] px-5 pt-[clamp(32px,7vw,88px)] pb-14 max-[760px]:px-3.5 max-[760px]:py-6">
      <span className="eyebrow inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1.5 text-[13px] font-bold uppercase tracking-[.08em] text-primary">
        Practice • Offline
      </span>
      <h1 className="mt-[18px] mb-3 text-[clamp(30px,5vw,50px)] tracking-tight">
        Luyện thi{' '}
        <span className="bg-linear-to-r from-[#7c3aed] via-[#4f46e5] to-[#0ea5a4] bg-clip-text text-transparent">
          Claude Certification
        </span>
      </h1>
      <p className="lead mb-10 max-w-[620px] text-[17px] text-muted max-[760px]:mb-[22px]">
        Chọn một chứng chỉ để bắt đầu. Học từng câu với giải thích chi tiết, hoặc chọn số câu để thi
        thử.
      </p>
      <div className="cards grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] gap-5 max-[760px]:grid-cols-[minmax(0,1fr)] max-[760px]:gap-3">
        {CERTS.map((cert) => {
          const count = QUESTION_COUNTS[cert.id as keyof typeof QUESTION_COUNTS];
          const saved = progress[cert.id];
          const done = Object.keys(saved?.checked || {}).length;
          return (
            <Link
              key={cert.id}
              to="/$cert/$mode/"
              params={{ cert: cert.id, mode: 'learn' }}
              data-cert={cert.id}
              className="cert-card no-underline text-ink relative flex flex-col gap-3.5 overflow-hidden rounded-[22px] border border-line bg-surface p-[26px] text-left text-ink no-underline shadow-panel transition-[transform,border-color,box-shadow] duration-200 before:absolute before:inset-x-0 before:top-0 before:h-[5px] before:bg-accent before:content-[''] after:absolute after:-right-[60px] after:-top-[60px] after:size-[180px] after:rounded-full after:bg-accent after:opacity-[.08] after:content-[''] hover:-translate-y-1 hover:border-accent hover:shadow-[0_14px_36px_rgba(20,23,43,.14)] max-[760px]:gap-2 max-[760px]:p-[18px]"
              style={{ '--accent': cert.accent } as CSSProperties}
            >
              <div className="badge grid min-w-[52px] h-[52px] place-items-center rounded-[15px] bg-accent px-2.5 text-sm font-extrabold tracking-[.02em] whitespace-nowrap text-white max-[760px]:h-[38px] max-[760px]:self-start">
                {cert.code}
              </div>
              <div>
                <h2 className="text-xl">{cert.name}</h2>
              </div>
              <div className="sub -mt-1.5 text-muted text-sm">{cert.sub}</div>
              <div className="desc flex-1 text-sm text-muted">{cert.desc}</div>
              <div className="bar h-1.5 overflow-hidden rounded-[9px] bg-gray-ui [&>i]:block [&>i]:h-full [&>i]:rounded-[9px] [&>i]:bg-accent [&>i]:transition-[width]">
                <i style={{ width: `${Math.round((done / count) * 100)}%` }} />
              </div>
              <div className="meta flex flex-wrap items-center justify-between gap-2.5 border-t border-dashed border-line pt-3.5 text-[13px] text-muted [&_b]:text-ink">
                <span>
                  <b>{count}</b> câu hỏi
                  {done > 0 && (
                    <>
                      {' '}
                      • Đã học <b>{done}</b>
                    </>
                  )}
                </span>
                <span className="go inline-flex items-center gap-1.5 font-bold text-accent">
                  {saved?.order?.length ? 'Tiếp tục' : 'Bắt đầu'}
                  <Icon name="arrowR" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
      <BackupPanel />
    </main>
  );
}
