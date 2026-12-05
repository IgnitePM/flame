import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Download, FileText, Lightbulb, Loader2, Plus, Save, Sparkles, Trash2, Upload, Wand2, X } from 'lucide-react';
import { normalizeHex, sectionHasContent } from './brandSections.js';

const inputClass =
  'w-full bg-white border border-slate-200 p-3.5 rounded-xl font-medium text-sm outline-none focus:ring-2 focus:ring-[#fd7414]';

const emptyColor = () => ({ name: '', hex: '', use: '' });

function sameValue(a, b) {
  return JSON.stringify({ t: a?.text || '', c: a?.colors || [] }) === JSON.stringify({ t: b?.text || '', c: b?.colors || [] });
}

/**
 * One brand section: title, description, "what to include" ideas, editor, Save and AI help.
 * AI output is shown as a suggestion first; nothing is overwritten until the user accepts and saves.
 */
export default function BrandSectionCard({ def, saved, onSave, onAi, onUpload, readOnly = false }) {
  const isColors = def.type === 'colors';
  const initial = useMemo(
    () => ({
      text: String(saved?.text || ''),
      colors: isColors ? (Array.isArray(saved?.colors) && saved.colors.length ? saved.colors : [emptyColor()]) : undefined,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saved?.text, JSON.stringify(saved?.colors || null), isColors],
  );
  const [draft, setDraft] = useState(initial);
  const [showIdeas, setShowIdeas] = useState(!sectionHasContent(def, saved));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [instruction, setInstruction] = useState('');
  const [useWebsite, setUseWebsite] = useState(true);
  const [suggestion, setSuggestion] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const files = Array.isArray(saved?.files) ? saved.files : [];

  const persistFiles = async (nextFiles) => {
    await onSave(def.id, { text: String(saved?.text || ''), files: nextFiles });
  };

  const handleFiles = async (list) => {
    const picked = Array.from(list || []);
    if (!picked.length || !onUpload) return;
    setUploading(true);
    setMessage('');
    try {
      const added = [];
      for (const f of picked) added.push(await onUpload(def.id, f));
      await persistFiles([...files, ...added]);
      setMessage(added.length > 1 ? `${added.length} files uploaded` : 'Uploaded');
      setTimeout(() => setMessage(''), 2500);
    } catch (err) {
      setMessage(err?.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const removeFile = async (idx) => {
    const f = files[idx];
    if (!window.confirm(`Remove ${f?.name || 'this file'} from the brand kit?`)) return;
    try {
      await persistFiles(files.filter((_, i) => i !== idx));
    } catch (err) {
      setMessage(err?.message || 'Could not remove the file.');
    }
  };

  useEffect(() => {
    setDraft(initial);
  }, [initial]);

  const dirty = !sameValue(draft, initial);
  const complete = sectionHasContent(def, saved);

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    try {
      const value = { text: draft.text };
      if (isColors) value.colors = (draft.colors || []).filter((c) => c.name || c.hex || c.use);
      await onSave(def.id, value);
      setMessage('Saved');
      setTimeout(() => setMessage(''), 2500);
    } catch (err) {
      setMessage(err?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const runAi = async (mode) => {
    setAiBusy(true);
    setMessage('');
    setSuggestion(null);
    try {
      const res = await onAi(def, {
        mode,
        instruction,
        useWebsite,
        currentText: draft.text,
        currentColors: isColors ? draft.colors : undefined,
      });
      if (!res?.text && !(res?.colors || []).length) throw new Error('The AI did not return anything. Try adding more detail.');
      setSuggestion(res);
    } catch (err) {
      setMessage(err?.message || 'AI request failed.');
    } finally {
      setAiBusy(false);
    }
  };

  const applySuggestion = (how) => {
    if (!suggestion) return;
    setDraft((d) => {
      const next = { ...d };
      if (suggestion.text) {
        next.text = how === 'append' && d.text.trim() ? `${d.text.trim()}\n\n${suggestion.text}` : suggestion.text;
      }
      if (isColors && Array.isArray(suggestion.colors) && suggestion.colors.length) {
        const existing = (d.colors || []).filter((c) => c.name || c.hex);
        next.colors = how === 'append' ? [...existing, ...suggestion.colors] : suggestion.colors;
      }
      return next;
    });
    setSuggestion(null);
  };

  const setColor = (i, key, val) =>
    setDraft((d) => ({ ...d, colors: d.colors.map((c, idx) => (idx === i ? { ...c, [key]: val } : c)) }));

  const hasText = !!draft.text.trim();

  return (
    <section
      id={`brand-section-${def.id}`}
      className="bg-white border border-slate-200 rounded-2xl sm:rounded-[28px] p-4 sm:p-6 shadow-sm space-y-4 scroll-mt-24"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                complete ? 'bg-emerald-500 text-white' : 'border-2 border-slate-200'
              }`}
              aria-label={complete ? 'Complete' : 'Not started'}
            >
              {complete ? <Check className="h-3 w-3" /> : null}
            </span>
            <h3 className="text-base sm:text-lg font-black text-slate-900">{def.title}</h3>
          </div>
          <p className="mt-1 text-sm text-slate-500 font-medium">{def.description}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowIdeas((v) => !v)}
          className="shrink-0 inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-700"
        >
          <Lightbulb className="h-3.5 w-3.5" />
          Ideas
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showIdeas ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {showIdeas ? (
        <div className="rounded-xl bg-orange-50/60 border border-orange-100 px-4 py-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-[#fd7414] mb-1.5">What to include</p>
          <ul className="grid gap-1 sm:grid-cols-2 text-sm text-slate-600 font-medium list-disc pl-5">
            {def.ideas.map((idea) => (
              <li key={idea}>{idea}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {isColors ? (
        <div className="space-y-2">
          {(draft.colors || []).map((c, i) => {
            const hex = normalizeHex(c.hex);
            return (
              <div key={i} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <label
                  className="relative h-11 w-11 shrink-0 rounded-xl border border-slate-200 overflow-hidden cursor-pointer"
                  style={{ background: hex || 'repeating-conic-gradient(#e2e8f0 0% 25%, #fff 0% 50%) 50% / 12px 12px' }}
                  title="Pick colour"
                >
                  {!readOnly ? (
                    <input
                      type="color"
                      value={hex || '#ffffff'}
                      onChange={(e) => setColor(i, 'hex', e.target.value.toUpperCase())}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                  ) : null}
                </label>
                <input
                  className={`${inputClass} sm:w-40`}
                  placeholder="Name (e.g. Brand orange)"
                  value={c.name}
                  disabled={readOnly}
                  onChange={(e) => setColor(i, 'name', e.target.value)}
                />
                <input
                  className={`${inputClass} sm:w-32 font-mono uppercase`}
                  placeholder="#FD7414"
                  value={c.hex}
                  disabled={readOnly}
                  onChange={(e) => setColor(i, 'hex', e.target.value)}
                  onBlur={(e) => {
                    const n = normalizeHex(e.target.value);
                    if (n) setColor(i, 'hex', n);
                  }}
                />
                <input
                  className={inputClass}
                  placeholder="Used for (buttons, headings, backgrounds…)"
                  value={c.use}
                  disabled={readOnly}
                  onChange={(e) => setColor(i, 'use', e.target.value)}
                />
                {!readOnly ? (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({ ...d, colors: d.colors.length > 1 ? d.colors.filter((_, idx) => idx !== i) : [emptyColor()] }))
                    }
                    className="p-2.5 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50"
                    aria-label="Remove colour"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            );
          })}
          {!readOnly ? (
            <button
              type="button"
              onClick={() => setDraft((d) => ({ ...d, colors: [...(d.colors || []), emptyColor()] }))}
              className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-slate-500 hover:text-[#fd7414]"
            >
              <Plus className="h-3.5 w-3.5" /> Add colour
            </button>
          ) : null}
        </div>
      ) : null}

      {def.uploads ? (
        <div className="space-y-3">
          {files.length ? (
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
              {files.map((f, i) => {
                const isImg = /^image\//.test(f.contentType || '');
                return (
                  <div key={`${f.url}-${i}`} className="group rounded-xl border border-slate-200 overflow-hidden bg-white">
                    <div
                      className="h-28 flex items-center justify-center p-3"
                      style={{ background: 'repeating-conic-gradient(#f1f5f9 0% 25%, #fff 0% 50%) 50% / 16px 16px' }}
                    >
                      {isImg ? (
                        <img src={f.url} alt={f.name} className="max-h-full max-w-full object-contain" loading="lazy" />
                      ) : (
                        <FileText className="h-10 w-10 text-slate-300" />
                      )}
                    </div>
                    <div className="flex items-center gap-1 border-t border-slate-100 px-2 py-1.5">
                      <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-slate-600" title={f.name}>
                        {f.name}
                      </span>
                      <a
                        href={f.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        aria-label={`Download ${f.name}`}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      {!readOnly ? (
                        <button
                          type="button"
                          onClick={() => removeFile(i)}
                          className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50"
                          aria-label={`Remove ${f.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
          {!readOnly ? (
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center cursor-pointer transition-colors ${
                dragOver ? 'border-[#fd7414] bg-orange-50' : 'border-slate-200 hover:border-slate-300 bg-slate-50/60'
              }`}
            >
              {uploading ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#fd7414]" />
              ) : (
                <Upload className="h-5 w-5 text-slate-400" />
              )}
              <span className="text-sm font-bold text-slate-600">
                {uploading ? 'Uploading…' : files.length ? 'Upload more logo files' : 'Upload logo files'}
              </span>
              <span className="text-xs font-medium text-slate-400">
                Drag and drop or click. PNG, JPG, SVG, WebP, PDF, AI or EPS, up to 4 MB each.
              </span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf,.ai,.eps,.svg"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          ) : !files.length ? (
            <p className="text-sm text-slate-400 font-medium">No files uploaded yet.</p>
          ) : null}
        </div>
      ) : null}

      <textarea
        className={`${inputClass} min-h-[140px] leading-relaxed resize-y`}
        placeholder={def.placeholder}
        value={draft.text}
        disabled={readOnly}
        onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
      />

      {suggestion ? (
        <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4 space-y-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-violet-600 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> AI suggestion: review before using
          </p>
          {Array.isArray(suggestion.colors) && suggestion.colors.length ? (
            <div className="flex flex-wrap gap-2">
              {suggestion.colors.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-200 px-2 py-1 text-xs font-bold text-slate-700">
                  <span className="h-4 w-4 rounded" style={{ background: normalizeHex(c.hex) || '#fff' }} />
                  {c.name || 'Colour'} {normalizeHex(c.hex)}
                </span>
              ))}
            </div>
          ) : null}
          {suggestion.text ? (
            <p className="whitespace-pre-wrap text-sm text-slate-700 font-medium leading-relaxed">{suggestion.text}</p>
          ) : null}
          {suggestion.note ? <p className="text-xs text-slate-500 font-medium">{suggestion.note}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applySuggestion('replace')}
              className="px-3 py-2 rounded-xl bg-violet-600 text-white text-xs font-black uppercase tracking-widest hover:bg-violet-700"
            >
              Use this
            </button>
            {hasText ? (
              <button
                type="button"
                onClick={() => applySuggestion('append')}
                className="px-3 py-2 rounded-xl bg-white border border-violet-200 text-violet-700 text-xs font-black uppercase tracking-widest hover:bg-violet-50"
              >
                Add to the end
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSuggestion(null)}
              className="px-3 py-2 rounded-xl text-slate-500 text-xs font-black uppercase tracking-widest hover:bg-slate-100"
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}

      {aiOpen && !readOnly ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">AI helper</p>
            <button type="button" onClick={() => setAiOpen(false)} className="text-slate-400 hover:text-slate-700" aria-label="Close AI helper">
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            className={inputClass}
            placeholder="Optional: tell the AI anything specific (e.g. keep it to 3 values, we're family run)"
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
          />
          <label className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <input type="checkbox" checked={useWebsite} onChange={(e) => setUseWebsite(e.target.checked)} className="accent-[#fd7414]" />
            Read our website for context
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => runAi('draft')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-black uppercase tracking-widest hover:bg-slate-800 disabled:opacity-50"
            >
              {aiBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {hasText ? 'Write a new draft' : 'Draft with AI'}
            </button>
            {hasText ? (
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => runAi('improve')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black uppercase tracking-widest hover:bg-slate-100 disabled:opacity-50"
              >
                <Wand2 className="h-3.5 w-3.5" /> Improve what's here
              </button>
            ) : null}
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => runAi('questions')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-black uppercase tracking-widest hover:bg-slate-100 disabled:opacity-50"
            >
              <Lightbulb className="h-3.5 w-3.5" /> Ask me questions
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-400">
          {saved?.updatedAt
            ? `Last saved ${new Date(saved.updatedAt).toLocaleString()}${saved.updatedByEmail ? ` by ${saved.updatedByEmail}` : ''}`
            : 'Not saved yet'}
          {message ? (
            <span className={`ml-2 font-bold ${/^(Saved|Uploaded|\d+ files uploaded)$/.test(message) ? 'text-emerald-600' : 'text-red-500'}`}>{message}</span>
          ) : null}
        </p>
        {!readOnly ? (
          <div className="flex items-center gap-2">
            {!aiOpen ? (
              <button
                type="button"
                onClick={() => setAiOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-violet-50 text-violet-700 text-xs font-black uppercase tracking-widest hover:bg-violet-100"
              >
                <Sparkles className="h-3.5 w-3.5" /> AI help
              </button>
            ) : null}
            <button
              type="button"
              disabled={!dirty || saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#fd7414] text-white text-xs font-black uppercase tracking-widest shadow-sm hover:bg-[#e8680f] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              {dirty || !saved?.updatedAt ? 'Save' : 'Saved'}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
