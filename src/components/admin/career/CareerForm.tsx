'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { inputCls, labelCls, errorCls, sectionHdCls } from '@/components/admin/shared/formStyles';
import { createCareer, updateCareer } from '@/lib/services/career';
import { CareerFormSchema } from '@/lib/schemas/career';
import type { TKLCareer, CareerFormData, CareerType, OrgType } from '@/lib/schemas/career';

// Skapa/redigera annons i career/ — används av /admin/career/new och
// /admin/career/edit?id=… (som hämtar initialData). Zod-validering sker här
// för fältfel; services/career.ts validerar igen innan skrivning.
interface CareerFormProps {
  mode: 'create' | 'edit';
  initialData?: TKLCareer;
}

type FormErrors = Partial<Record<keyof CareerFormData, string>>;

const TYPES: { value: CareerType; label: string }[] = [
  { value: 'exjobb',     label: 'Exjobb'     },
  { value: 'jobb',       label: 'Jobb'       },
  { value: 'sommarjobb', label: 'Sommarjobb' },
  { value: 'praktik',    label: 'Praktik'    },
  { value: 'trainee',    label: 'Trainee'    },
];

const ORG_TYPES: { value: OrgType; label: string }[] = [
  { value: 'company', label: 'Företag'              },
  { value: 'public',  label: 'Myndighet / institut' },
];

// <input type="datetime-local"> kräver "YYYY-MM-DDTHH:mm" i lokal tid utan zon,
// medan Firestore lagrar ISO i UTC — därav konverteringen åt båda håll.
function toDatetimeLocal(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocal(local: string): string {
  if (!local) return '';
  const d = new Date(local);
  if (isNaN(d.getTime())) return '';
  return d.toISOString();
}

export function CareerForm({ mode, initialData }: CareerFormProps) {
  const router = useRouter();

  const [title, setTitle]                   = useState(initialData?.title ?? '');
  const [titleEn, setTitleEn]               = useState(initialData?.titleEn ?? '');
  const [company, setCompany]               = useState(initialData?.company ?? '');
  const [type, setType]                     = useState<CareerType>(initialData?.type ?? 'exjobb');
  const [location, setLocation]             = useState(initialData?.location ?? '');
  const [description, setDescription]       = useState(initialData?.description ?? '');
  const [descriptionEn, setDescriptionEn]   = useState(initialData?.descriptionEn ?? '');
  const [startDate, setStartDate]           = useState(initialData?.startDate ?? '');
  const [startDateEn, setStartDateEn]       = useState(initialData?.startDateEn ?? '');
  const [deadline, setDeadline]             = useState(toDatetimeLocal(initialData?.deadline));
  const [applyUrl, setApplyUrl]             = useState(initialData?.applyUrl ?? '');
  const [published, setPublished]           = useState(initialData?.published ?? false);
  const [orgType, setOrgType]               = useState<OrgType>(initialData?.orgType ?? 'company');
  const [requirements, setRequirements]     = useState(initialData?.requirements ?? '');
  const [requirementsEn, setRequirementsEn] = useState(initialData?.requirementsEn ?? '');
  const [studentTask, setStudentTask]       = useState(initialData?.studentTask ?? '');
  const [studentTaskEn, setStudentTaskEn]   = useState(initialData?.studentTaskEn ?? '');
  const [contactName, setContactName]       = useState(initialData?.contactName ?? '');
  const [contactEmail, setContactEmail]     = useState(initialData?.contactEmail ?? '');

  const [errors, setErrors]           = useState<FormErrors>({});
  const [submitting, setSubmitting]   = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (mode === 'edit' && !initialData) {
      setSubmitError('Annonsdata saknas — ladda om sidan och försök igen.');
      return;
    }

    const formData = {
      title,
      titleEn: titleEn || undefined,
      company,
      type,
      orgType,
      location,
      description: description || undefined,
      descriptionEn: descriptionEn || undefined,
      requirements: requirements || undefined,
      requirementsEn: requirementsEn || undefined,
      // Studentens uppgift gäller bara exjobb — rensa annars så att gamla värden inte ligger kvar
      studentTask: type === 'exjobb' ? studentTask || undefined : undefined,
      studentTaskEn: type === 'exjobb' ? studentTaskEn || undefined : undefined,
      contactName: contactName || undefined,
      contactEmail: contactEmail.trim() || undefined,
      startDate: startDate || undefined,
      startDateEn: startDateEn || undefined,
      deadline: fromDatetimeLocal(deadline),
      applyUrl: applyUrl || undefined,
      published,
    };

    const result = CareerFormSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: FormErrors = {};
      for (const err of result.error.issues) {
        const field = err.path[0] as keyof CareerFormData;
        if (field && !fieldErrors[field]) fieldErrors[field] = err.message;
      }
      setErrors(fieldErrors);
      // Fokusera första felfältet — annars händer "ingenting" hörbart för
      // skärmläsaranvändare när submit misslyckas. Nyckelordningen = DOM-ordningen.
      const fieldIds: Partial<Record<keyof CareerFormData, string>> = {
        title: 'cf-title',
        titleEn: 'cf-title-en',
        company: 'cf-company',
        location: 'cf-location',
        description: 'cf-description',
        descriptionEn: 'cf-description-en',
        requirements: 'cf-requirements',
        requirementsEn: 'cf-requirements-en',
        studentTask: 'cf-student-task',
        studentTaskEn: 'cf-student-task-en',
        contactName: 'cf-contact-name',
        contactEmail: 'cf-contact-email',
        startDate: 'cf-start-date',
        startDateEn: 'cf-start-date-en',
        deadline: 'cf-deadline',
        applyUrl: 'cf-apply-url',
      };
      const firstField = (Object.keys(fieldIds) as (keyof CareerFormData)[]).find(k => fieldErrors[k]);
      if (firstField) document.getElementById(fieldIds[firstField]!)?.focus();
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      if (mode === 'create') {
        await createCareer(result.data);
      } else {
        await updateCareer(initialData!.id, result.data);
      }
      router.push('/admin/career');
    } catch {
      setSubmitError('Något gick fel. Försök igen.');
    } finally {
      setSubmitting(false);
    }
  };

  const reqMark = <span className="text-[oklch(65%_0.2_25)]" aria-hidden="true">*</span>;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="flex items-start justify-between mb-8 gap-4">
        <div>
          <Link
            href="/admin/career"
            className="text-xs text-[oklch(40%_0.02_265)] hover:text-[oklch(60%_0.02_265)] transition-colors mb-2 flex items-center gap-1"
          >
            ← Tillbaka till annonser
          </Link>
          <h1 className="font-(family-name:--font-heading) text-xl font-bold text-[oklch(88%_0.01_265)]">
            {mode === 'create' ? 'Ny annons' : 'Redigera annons'}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 mt-6 shrink-0">
          <span className="text-xs font-medium text-[oklch(50%_0.02_265)]">
            {published ? 'Publicerad' : 'Utkast'}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={published}
            aria-label={published ? 'Avpublicera' : 'Publicera'}
            onClick={() => setPublished(v => !v)}
            className={`relative w-14 h-8 rounded-full transition-colors duration-200 ${
              published ? 'bg-[oklch(55%_0.12_265)]' : 'bg-[oklch(28%_0.015_265)]'
            }`}
          >
            <span
              className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                published ? 'translate-x-6' : ''
              }`}
            />
          </button>
        </div>
      </div>

      <div className="space-y-10 max-w-5xl">
        <section>
          <h2 className={sectionHdCls}>Identitet</h2>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cf-title" className={labelCls}>Titel (sv) {reqMark}</label>
                <input id="cf-title" type="text" value={title}
                  onChange={e => setTitle(e.target.value)} className={inputCls}
                  aria-required="true"
                  aria-invalid={errors.title ? true : undefined}
                  aria-describedby={errors.title ? 'cf-title-error' : undefined} />
                {errors.title && <p id="cf-title-error" role="alert" className={errorCls}>{errors.title}</p>}
              </div>
              <div>
                <label htmlFor="cf-title-en" className={labelCls}>Titel (en, valfritt)</label>
                <input id="cf-title-en" type="text" maxLength={120} value={titleEn}
                  onChange={e => setTitleEn(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cf-company" className={labelCls}>Företag {reqMark}</label>
                <input id="cf-company" type="text" value={company}
                  onChange={e => setCompany(e.target.value)} className={inputCls}
                  aria-required="true"
                  aria-invalid={errors.company ? true : undefined}
                  aria-describedby={errors.company ? 'cf-company-error' : undefined} />
                {errors.company && <p id="cf-company-error" role="alert" className={errorCls}>{errors.company}</p>}
              </div>
              <div>
                <label htmlFor="cf-location" className={labelCls}>Ort {reqMark}</label>
                <input id="cf-location" type="text" value={location}
                  onChange={e => setLocation(e.target.value)} className={inputCls}
                  aria-required="true"
                  aria-invalid={errors.location ? true : undefined}
                  aria-describedby={errors.location ? 'cf-location-error' : undefined} />
                {errors.location && <p id="cf-location-error" role="alert" className={errorCls}>{errors.location}</p>}
              </div>
            </div>
            <div>
              <p id="cf-type-label" className={labelCls}>Typ {reqMark}</p>
              <div role="group" aria-labelledby="cf-type-label" className="flex flex-wrap gap-2">
                {TYPES.map(t => (
                  <button
                    key={t.value}
                    type="button"
                    aria-pressed={type === t.value}
                    onClick={() => setType(t.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                      type === t.value
                        ? 'bg-[oklch(55%_0.12_265)] text-white'
                        : 'bg-[oklch(18%_0.012_265)] border border-[oklch(28%_0.015_265)] text-[oklch(52%_0.02_265)] hover:text-[oklch(80%_0.01_265)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p id="cf-org-label" className={labelCls}>Organisationstyp</p>
              <div role="group" aria-labelledby="cf-org-label" className="flex flex-wrap gap-2">
                {ORG_TYPES.map(o => (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={orgType === o.value}
                    onClick={() => setOrgType(o.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                      orgType === o.value
                        ? 'bg-[oklch(55%_0.12_265)] text-white'
                        : 'bg-[oklch(18%_0.012_265)] border border-[oklch(28%_0.015_265)] text-[oklch(52%_0.02_265)] hover:text-[oklch(80%_0.01_265)]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section>
          <h2 className={sectionHdCls}>Innehåll</h2>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cf-description" className={labelCls}>Beskrivning (sv, valfritt)</label>
                <textarea id="cf-description" value={description}
                  onChange={e => setDescription(e.target.value)} rows={5} className={inputCls}
                  aria-invalid={errors.description ? true : undefined}
                  aria-describedby={errors.description ? 'cf-description-error' : undefined} />
                {errors.description && <p id="cf-description-error" role="alert" className={errorCls}>{errors.description}</p>}
              </div>
              <div>
                <label htmlFor="cf-description-en" className={labelCls}>Beskrivning (en, valfritt)</label>
                <textarea id="cf-description-en" value={descriptionEn}
                  onChange={e => setDescriptionEn(e.target.value)} rows={5} className={inputCls}
                  aria-invalid={errors.descriptionEn ? true : undefined}
                  aria-describedby={errors.descriptionEn ? 'cf-description-en-error' : undefined} />
                {errors.descriptionEn && <p id="cf-description-en-error" role="alert" className={errorCls}>{errors.descriptionEn}</p>}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cf-requirements" className={labelCls}>Kompletterande kunskap (sv, valfritt)</label>
                <textarea id="cf-requirements" value={requirements}
                  onChange={e => setRequirements(e.target.value)} rows={4} className={inputCls}
                  aria-invalid={errors.requirements ? true : undefined}
                  aria-describedby={errors.requirements ? 'cf-requirements-error' : undefined} />
                {errors.requirements && <p id="cf-requirements-error" role="alert" className={errorCls}>{errors.requirements}</p>}
              </div>
              <div>
                <label htmlFor="cf-requirements-en" className={labelCls}>Kompletterande kunskap (en, valfritt)</label>
                <textarea id="cf-requirements-en" value={requirementsEn}
                  onChange={e => setRequirementsEn(e.target.value)} rows={4} className={inputCls}
                  aria-invalid={errors.requirementsEn ? true : undefined}
                  aria-describedby={errors.requirementsEn ? 'cf-requirements-en-error' : undefined} />
                {errors.requirementsEn && <p id="cf-requirements-en-error" role="alert" className={errorCls}>{errors.requirementsEn}</p>}
              </div>
            </div>
            {type === 'exjobb' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cf-student-task" className={labelCls}>Studentens uppgift (sv, valfritt)</label>
                  <textarea id="cf-student-task" value={studentTask}
                    onChange={e => setStudentTask(e.target.value)} rows={4} className={inputCls}
                    aria-invalid={errors.studentTask ? true : undefined}
                    aria-describedby={errors.studentTask ? 'cf-student-task-error' : undefined} />
                  {errors.studentTask && <p id="cf-student-task-error" role="alert" className={errorCls}>{errors.studentTask}</p>}
                </div>
                <div>
                  <label htmlFor="cf-student-task-en" className={labelCls}>Studentens uppgift (en, valfritt)</label>
                  <textarea id="cf-student-task-en" value={studentTaskEn}
                    onChange={e => setStudentTaskEn(e.target.value)} rows={4} className={inputCls}
                    aria-invalid={errors.studentTaskEn ? true : undefined}
                    aria-describedby={errors.studentTaskEn ? 'cf-student-task-en-error' : undefined} />
                  {errors.studentTaskEn && <p id="cf-student-task-en-error" role="alert" className={errorCls}>{errors.studentTaskEn}</p>}
                </div>
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 className={sectionHdCls}>Kontakt (visas publikt om ifylld)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="cf-contact-name" className={labelCls}>Kontaktperson (valfritt)</label>
              <input id="cf-contact-name" type="text" value={contactName}
                onChange={e => setContactName(e.target.value)} className={inputCls}
                aria-invalid={errors.contactName ? true : undefined}
                aria-describedby={errors.contactName ? 'cf-contact-name-error' : undefined} />
              {errors.contactName && <p id="cf-contact-name-error" role="alert" className={errorCls}>{errors.contactName}</p>}
            </div>
            <div>
              <label htmlFor="cf-contact-email" className={labelCls}>Kontakt-e-post (valfritt)</label>
              <input id="cf-contact-email" type="email" value={contactEmail}
                onChange={e => setContactEmail(e.target.value)} className={inputCls}
                aria-invalid={errors.contactEmail ? true : undefined}
                aria-describedby={errors.contactEmail ? 'cf-contact-email-error' : undefined} />
              {errors.contactEmail && <p id="cf-contact-email-error" role="alert" className={errorCls}>{errors.contactEmail}</p>}
            </div>
          </div>
        </section>

        <section>
          <h2 className={sectionHdCls}>Datum & Ansökan</h2>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cf-start-date" className={labelCls}>Startperiod (sv, valfritt)</label>
                <input id="cf-start-date" type="text" maxLength={120} value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  placeholder="t.ex. VT26" className={inputCls} />
              </div>
              <div>
                <label htmlFor="cf-start-date-en" className={labelCls}>Startperiod (en, valfritt)</label>
                <input id="cf-start-date-en" type="text" maxLength={120} value={startDateEn}
                  onChange={e => setStartDateEn(e.target.value)}
                  placeholder="e.g. Spring 2026" className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cf-deadline" className={labelCls}>Deadline {reqMark}</label>
                <input id="cf-deadline" type="datetime-local" value={deadline}
                  onChange={e => setDeadline(e.target.value)} className={inputCls}
                  aria-required="true"
                  aria-invalid={errors.deadline ? true : undefined}
                  aria-describedby={errors.deadline ? 'cf-deadline-error' : undefined} />
                {errors.deadline && <p id="cf-deadline-error" role="alert" className={errorCls}>{errors.deadline}</p>}
              </div>
              <div>
                <label htmlFor="cf-apply-url" className={labelCls}>Ansökningslänk (valfritt)</label>
                <input id="cf-apply-url" type="url" value={applyUrl}
                  onChange={e => setApplyUrl(e.target.value)}
                  placeholder="https://" className={inputCls}
                  aria-invalid={errors.applyUrl ? true : undefined}
                  aria-describedby={errors.applyUrl ? 'cf-apply-url-error' : undefined} />
                {errors.applyUrl && <p id="cf-apply-url-error" role="alert" className={errorCls}>{errors.applyUrl}</p>}
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="flex items-center justify-between mt-10 pt-6 border-t border-[oklch(20%_0.012_265)] max-w-5xl">
        <div>
          {submitError && <p className={errorCls} role="alert">{submitError}</p>}
        </div>
        <div className="flex gap-3">
          <Link
            href="/admin/career"
            className="px-4 py-2 text-sm font-medium text-[oklch(50%_0.02_265)] hover:text-[oklch(80%_0.01_265)] transition-colors rounded-lg"
          >
            Avbryt
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[oklch(55%_0.12_265)] text-white hover:bg-[oklch(60%_0.12_265)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {submitting ? 'Sparar…' : (mode === 'create' ? 'Skapa annons' : 'Spara ändringar')}
          </button>
        </div>
      </div>
    </form>
  );
}
