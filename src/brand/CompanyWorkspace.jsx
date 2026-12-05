import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Building2, Download, Loader2, Palette, Users } from 'lucide-react';
import ClientPortalToolsPanel from '../components/ClientPortalToolsPanel.jsx';
import BrandSectionCard from './BrandSectionCard.jsx';
import {
  BRAND_AREAS,
  areaById,
  areaToMarkdown,
  brandScriptSummary,
  sectionHasContent,
  sectionsForArea,
} from './brandSections.js';
import { BRANDSCRIPT_TOOL_ID, brandAi, loadBrandWorkspace, saveBrandSection, uploadBrandFile } from './brandApi.js';

const SUB_TABS = [
  { id: 'profile', label: 'Profile', icon: Building2 },
  { id: 'guidelines', label: 'Brand Guidelines', icon: BookOpen },
  { id: 'kit', label: 'Brand Kit', icon: Palette },
  { id: 'target', label: 'Target Market', icon: Users },
];

const chip = (active) =>
  `inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-colors whitespace-nowrap ${
    active ? 'bg-[#fd7414] text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
  }`;

function readSubFromUrl() {
  try {
    const v = new URLSearchParams(window.location.search).get('sub');
    return SUB_TABS.some((t) => t.id === v) ? v : null;
  } catch {
    return null;
  }
}

function writeSubToUrl(sub) {
  try {
    const url = new URL(window.location.href);
    if (sub && sub !== 'profile') url.searchParams.set('sub', sub);
    else url.searchParams.delete('sub');
    window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    /* ignore */
  }
}

function downloadMarkdown(filename, body) {
  const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Company tab body for the client portal and the CRM client page.
 * `profile` is the existing profile panel (editable in the portal, summary in the CRM).
 */
export default function CompanyWorkspace({ client, user, profile, mode = 'portal', readOnly = false }) {
  const [sub, setSub] = useState(() => readSubFromUrl() || 'profile');
  const [sections, setSections] = useState({ guidelines: {}, kit: {}, target: {} });
  const [journey, setJourney] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [targetView, setTargetView] = useState('audience');

  const reload = useCallback(async () => {
    if (!client?.id) return;
    setLoadError('');
    try {
      const res = await loadBrandWorkspace(client.id);
      setSections({ guidelines: {}, kit: {}, target: {}, ...res.sections });
      setJourney(res.journey);
    } catch (err) {
      setLoadError(err?.message || 'Could not load brand details.');
    } finally {
      setLoaded(true);
    }
  }, [client?.id]);

  useEffect(() => {
    setLoaded(false);
    reload();
  }, [reload]);

  const changeSub = (id) => {
    setSub(id);
    writeSubToUrl(id);
    if (id === 'target') reload();
  };

  const progress = useMemo(() => {
    const out = {};
    for (const a of BRAND_AREAS) {
      const defs = sectionsForArea(a.id);
      out[a.id] = { done: defs.filter((d) => sectionHasContent(d, sections[a.id]?.[d.id])).length, total: defs.length };
    }
    return out;
  }, [sections]);

  const journeyText = useMemo(() => brandScriptSummary(journey), [journey]);

  const buildContext = useCallback(
    (areaId, sectionId) => {
      const parts = [];
      for (const a of BRAND_AREAS) {
        const filtered = Object.fromEntries(
          Object.entries(sections[a.id] || {}).filter(([id]) => !(a.id === areaId && id === sectionId)),
        );
        const md = areaToMarkdown(a.id, filtered);
        if (md.split('\n').length > 2) parts.push(md);
      }
      return parts.join('\n\n').slice(0, 14000);
    },
    [sections],
  );

  const handleSave = async (areaId, sectionId, value) => {
    const entry = await saveBrandSection({ client, areaId, sectionId, value, email: user?.email || '' });
    setSections((prev) => ({ ...prev, [areaId]: { ...(prev[areaId] || {}), [sectionId]: entry } }));
  };

  const handleAi = async (areaId, def, opts) =>
    brandAi({
      clientId: client.id,
      action: opts.mode,
      area: areaById(areaId)?.title || areaId,
      section: { id: def.id, title: def.title, description: def.description, ideas: def.ideas, type: def.type || 'text' },
      currentText: opts.currentText || '',
      currentColors: opts.currentColors || null,
      instruction: opts.instruction || '',
      useWebsite: !!opts.useWebsite,
      company: {
        name: client?.name || '',
        website: client?.website || '',
        industry: client?.industry || '',
        description: client?.companyDescription || '',
        city: client?.city || '',
        region: client?.region || '',
      },
      brandContext: buildContext(areaId, def.id),
      brandScript: journeyText,
    });

  const exportAll = () => {
    const name = client?.name || 'Client';
    const body = [
      `# ${name} Brand Guidelines`,
      '',
      ...BRAND_AREAS.map((a) => areaToMarkdown(a.id, sections[a.id] || {})),
      journeyText ? `\n# BrandScript summary\n\n${journeyText}` : '',
    ].join('\n\n');
    downloadMarkdown(`${name.replace(/[^a-z0-9]+/gi, '-')}-Brand-Guidelines.md`, body);
  };

  const area = areaById(sub);
  const defs = area ? sectionsForArea(area.id) : [];
  const prog = area ? progress[area.id] : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const p = progress[t.id];
            return (
              <button key={t.id} type="button" onClick={() => changeSub(t.id)} className={chip(sub === t.id)}>
                <Icon className="h-3.5 w-3.5" />
                {t.label}
                {p && loaded ? (
                  <span className={`text-[10px] ${sub === t.id ? 'text-white/80' : 'text-slate-400'}`}>
                    {p.done}/{p.total}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {sub !== 'profile' ? (
          <button
            type="button"
            onClick={exportAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-600 text-xs font-black uppercase tracking-widest hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        ) : null}
      </div>

      {sub === 'profile' ? profile : null}

      {area ? (
        <>
          <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-[32px] p-4 sm:p-8 shadow-sm space-y-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Brand</p>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900">{area.title}</h2>
              <p className="mt-1 text-sm text-slate-500 font-medium max-w-3xl">{area.blurb}</p>
              {mode === 'portal' ? (
                <p className="mt-2 text-sm text-slate-500 font-medium max-w-3xl">
                  Fill in what you can, save as you go and leave the rest blank. We'll go through it together during
                  onboarding. Use AI help if you're stuck on where to start.
                </p>
              ) : null}
            </div>
            {prog ? (
              <div>
                <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
                  <span>
                    {prog.done} of {prog.total} sections complete
                  </span>
                  <span>{Math.round((prog.done / Math.max(prog.total, 1)) * 100)}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full bg-[#fd7414] transition-all" style={{ width: `${(prog.done / Math.max(prog.total, 1)) * 100}%` }} />
                </div>
              </div>
            ) : null}
            {area.id === 'target' ? (
              <div className="flex gap-2">
                <button type="button" className={chip(targetView === 'audience')} onClick={() => setTargetView('audience')}>
                  Audience profile
                </button>
                <button
                  type="button"
                  className={chip(targetView === 'brandscript')}
                  onClick={() => setTargetView('brandscript')}
                >
                  BrandScript
                </button>
              </div>
            ) : null}
            {area.id !== 'target' || targetView === 'audience' ? (
              <div className="flex flex-wrap gap-1.5">
                {defs.map((d) => {
                  const done = sectionHasContent(d, sections[area.id]?.[d.id]);
                  return (
                    <a
                      key={d.id}
                      href={`#brand-section-${d.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(`brand-section-${d.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                        done ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
                      }`}
                    >
                      {d.title}
                    </a>
                  );
                })}
              </div>
            ) : null}
            {loadError ? <p className="text-xs font-bold text-amber-700">{loadError}</p> : null}
          </div>

          {!loaded ? (
            <p className="flex items-center gap-2 text-sm font-bold text-slate-400 px-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </p>
          ) : area.id === 'target' && targetView === 'brandscript' ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-500 font-medium px-1 max-w-3xl">
                The BrandScript maps your customer's story: what they want, what's in the way, how you guide them and
                what success looks like. It's the same tool as Portal Tools, so work saved here shows up there too, and
                AI help in every brand section uses it.
              </p>
              <ClientPortalToolsPanel client={client} user={user} initialToolId={BRANDSCRIPT_TOOL_ID} lockTool />
            </div>
          ) : (
            <div className="space-y-4">
              {area.id === 'target' ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">From your BrandScript</p>
                    <button
                      type="button"
                      onClick={() => setTargetView('brandscript')}
                      className="text-xs font-black uppercase tracking-widest text-[#fd7414] hover:text-[#e8680f]"
                    >
                      {journeyText ? 'Open BrandScript' : 'Start the BrandScript'}
                    </button>
                  </div>
                  {journeyText ? (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 font-medium leading-relaxed">{journeyText}</p>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500 font-medium">
                      No BrandScript yet. Working through it first makes the sections below much easier to fill in.
                    </p>
                  )}
                </div>
              ) : null}
              {defs.map((def) => (
                <BrandSectionCard
                  key={`${area.id}-${def.id}`}
                  def={def}
                  saved={sections[area.id]?.[def.id]}
                  readOnly={readOnly}
                  onSave={(sectionId, value) => handleSave(area.id, sectionId, value)}
                  onAi={(d, opts) => handleAi(area.id, d, opts)}
                  onUpload={(sectionId, file) =>
                    uploadBrandFile({ clientId: client.id, sectionId, file, email: user?.email || '' })
                  }
                />
              ))}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
