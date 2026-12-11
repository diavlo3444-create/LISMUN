import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ApplicationAttachmentRef } from '../../../shared/types';
import { formatBytes, type TeamTrack } from './trackCatalog';

export interface ActiveUploadItem {
  tempId: string;
  fileName: string;
  sizeBytes: number;
  progress: number;
}

interface SupportingInfoStageProps {
  track: TeamTrack;
  trackTitle: string;
  trackOpen: boolean;
  portfolioUrl: string;
  medHas: boolean;
  medDetails: string;
  attachments: ApplicationAttachmentRef[];
  localPreviews: Record<string, string>;
  activeUploads: ActiveUploadItem[];
  fieldErrors: Record<string, string>;
  onPortfolioChange: (val: string) => void;
  onMedHasChange: (val: boolean) => void;
  onMedDetailsChange: (val: string) => void;
  onFilesSelected: (files: FileList | null) => void;
  onReplaceAttachment: (targetId: string, files: FileList | null) => void;
  onRemoveAttachment: (id: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

const INPUT_CLS =
  'mt-1.5 w-full min-h-[44px] border border-[#B89A62]/30 bg-[#030914] px-3.5 py-2.5 text-sm text-[#E8E1D2] placeholder-[#E8E1D2]/35 transition-colors duration-150 focus:border-[#D5BD8B] focus:outline-none focus:ring-1 focus:ring-[#83B5ED]/35';

export const SupportingInfoStage: React.FC<SupportingInfoStageProps> = ({
  track,
  trackTitle,
  trackOpen,
  portfolioUrl,
  medHas,
  medDetails,
  attachments,
  localPreviews,
  activeUploads,
  fieldErrors,
  onPortfolioChange,
  onMedHasChange,
  onMedDetailsChange,
  onFilesSelected,
  onReplaceAttachment,
  onRemoveAttachment,
  onBack,
  onContinue,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const replaceTargetRef = useRef<string | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const isUploading = activeUploads.length > 0;
  const showPortfolio = track === 'press' || track === 'media';
  const showMedicalSection = track !== 'media' && track !== 'security';

  return (
    <div className="space-y-6">
      {/* Stage Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#B89A62]/20 pb-4">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#83B5ED] uppercase">
            Step 3 of 5 · Supporting Materials
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium text-[#E8E1D2] sm:text-3xl">
            Supporting Information &amp; Attachments
          </h3>
          <p className="mt-1 font-sans text-xs text-[#E8E1D2]/68">
            All materials in this step are optional unless applicable to your{' '}
            {trackTitle} application.
          </p>
        </div>

        <span className="font-mono text-[11px] tabular-nums text-[#83B5ED]">
          {attachments.length} file{attachments.length === 1 ? '' : 's'} attached
        </span>
      </div>

      {/* Portfolio URL (Press & Media) */}
      {showPortfolio && (
        <section
          aria-labelledby="supporting-portfolio-heading"
          className="border border-[#B89A62]/22 bg-[#040D1B]/75 p-5 sm:p-6"
        >
          <div className="mb-3 flex items-center gap-2 text-[#D5BD8B]">
            <LinkIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h4
              id="supporting-portfolio-heading"
              className="font-mono text-[11px] tracking-[0.16em] uppercase"
            >
              {track === 'press'
                ? 'Published Clips or Writing Portfolio (Optional)'
                : 'Visual Portfolio, Gallery or Showreel Link (Optional)'}
            </h4>
          </div>

          <label
            htmlFor="app-portfolio"
            className="block font-sans text-xs text-[#E8E1D2]/75"
          >
            {track === 'press'
              ? 'Share a Google Drive, personal blog, or publication link showcasing your writing.'
              : 'Share a Behance, Vimeo, YouTube, or Google Drive link showcasing photography or video work.'}
          </label>
          <input
            id="app-portfolio"
            type="url"
            inputMode="url"
            value={portfolioUrl}
            onChange={(e) => onPortfolioChange(e.target.value)}
            placeholder="https://portfolio.example.com"
            className={INPUT_CLS}
          />
          {fieldErrors.portfolio_url && (
            <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
              {fieldErrors.portfolio_url}
            </p>
          )}
        </section>
      )}

      {/* Drag-and-Drop File Upload Zone */}
      <section
        aria-labelledby="supporting-uploads-heading"
        className="border border-[#B89A62]/22 bg-[#040D1B]/75 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h4
              id="supporting-uploads-heading"
              className="font-mono text-[11px] tracking-[0.16em] text-[#D5BD8B] uppercase"
            >
              {track === 'security'
                ? 'Proof of Experience or Certificates (Optional)'
                : 'Certificates, Samples & Supporting Documents (Optional)'}
            </h4>
            <p className="mt-1 font-sans text-xs text-[#E8E1D2]/65">
              Accepted formats: PDF, JPG, JPEG, PNG · Maximum 15 MB per file.
              Files are stored privately for authorized reviewers only.
            </p>
          </div>
        </div>

        <label
          onDragOver={(ev) => {
            ev.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(ev) => {
            ev.preventDefault();
            setDragActive(false);
            if (!isUploading) {
              onFilesSelected(ev.dataTransfer.files);
            }
          }}
          className={`mt-4 flex min-h-[152px] cursor-pointer flex-col items-center justify-center gap-2.5 border border-dashed px-4 py-6 text-center transition-colors duration-150 ${
            dragActive
              ? 'border-[#D5BD8B] bg-[#102440]'
              : 'border-[#B89A62]/35 bg-[#030914] hover:border-[#D5BD8B]/70'
          }`}
        >
          <Upload className="h-6 w-6 text-[#D5BD8B]" aria-hidden="true" />
          <span className="font-sans text-sm font-medium text-[#E8E1D2]">
            {isUploading
              ? `Uploading ${activeUploads.length} file${activeUploads.length === 1 ? '' : 's'}...`
              : 'Drag files here or click to browse'}
          </span>
          <span className="font-mono text-[11px] text-[#E8E1D2]/55">
            PDF, JPG, JPEG, PNG · Up to 15 MB each
          </span>
          <input
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            disabled={isUploading}
            onChange={(e) => {
              onFilesSelected(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />
        </label>

        {/* Hidden single-file input for Replace action */}
        <input
          ref={replaceInputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          onChange={(e) => {
            const targetId = replaceTargetRef.current;
            if (targetId && e.target.files?.length) {
              onReplaceAttachment(targetId, e.target.files);
            }
            replaceTargetRef.current = null;
            e.target.value = '';
          }}
          className="hidden"
        />

        {/* In-progress Uploads */}
        <AnimatePresence initial={false}>
          {activeUploads.map((item) => (
            <motion.div
              key={item.tempId}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-3 border border-[#83B5ED]/40 bg-[#030914] p-3.5"
            >
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="truncate font-medium text-[#E8E1D2]">
                  {item.fileName}
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#83B5ED]">
                  {item.progress}% · {formatBytes(item.sizeBytes)}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mt-2 h-1 w-full overflow-hidden bg-[#263D59]/60"
              >
                <div
                  className="h-full origin-left bg-[#83B5ED] transition-transform duration-150"
                  style={{
                    transform: `scaleX(${Math.max(0.05, item.progress / 100)})`,
                  }}
                />
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Uploaded Attachment List */}
        <AnimatePresence initial={false}>
          {attachments.length > 0 && (
            <ul className="mt-4 divide-y divide-[#B89A62]/15 border border-[#B89A62]/25 bg-[#030914]">
              {attachments.map((att) => {
                const isImage = att.mime_type.startsWith('image/');
                const previewSrc = localPreviews[att.id];

                return (
                  <motion.li
                    key={att.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      {previewSrc && isImage ? (
                        <img
                          src={previewSrc}
                          alt={`Preview of ${att.file_name}`}
                          className="h-11 w-11 shrink-0 border border-[#B89A62]/30 object-cover"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#B89A62]/25 bg-[#071426] text-[#D5BD8B]">
                          {isImage ? (
                            <ImageIcon className="h-5 w-5" aria-hidden="true" />
                          ) : (
                            <FileText className="h-5 w-5" aria-hidden="true" />
                          )}
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#E8E1D2]">
                          {att.file_name}
                        </p>
                        <p className="mt-0.5 font-mono text-[10.5px] tabular-nums text-[#83B5ED]">
                          {att.mime_type.replace('application/', '').toUpperCase()}{' '}
                          · {formatBytes(att.size_bytes)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => {
                          replaceTargetRef.current = att.id;
                          replaceInputRef.current?.click();
                        }}
                        aria-label={`Replace ${att.file_name}`}
                        className="atlas-tactile inline-flex min-h-[44px] items-center gap-1.5 border border-[#263D59]/75 px-3 py-2 font-mono text-[10.5px] text-[#83B5ED] uppercase transition-colors hover:border-[#D5BD8B]/60 hover:text-[#D5BD8B] disabled:opacity-45"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Replace</span>
                      </button>

                      <button
                        type="button"
                        disabled={isUploading}
                        onClick={() => onRemoveAttachment(att.id)}
                        aria-label={`Remove ${att.file_name}`}
                        className="atlas-tactile inline-flex min-h-[44px] items-center gap-1.5 border border-[#EF4444]/35 px-3 py-2 font-mono text-[10.5px] text-[#FCA5A5] uppercase transition-colors hover:border-[#EF4444] hover:text-white disabled:opacity-45"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </AnimatePresence>
      </section>

      {/* Confidential Medical Disclosure (Volunteers & Press; Media captures in Q17) */}
      {showMedicalSection && (
        <section
          aria-labelledby="supporting-medical-heading"
          className="border border-[#B89A62]/22 bg-[#040D1B]/75 p-5 sm:p-6"
        >
          <div className="flex items-center gap-2 text-[#83B5ED]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h4
              id="supporting-medical-heading"
              className="font-mono text-[11px] tracking-[0.16em] uppercase"
            >
              Confidential Medical Disclosure (Optional · Admin-Only)
            </h4>
          </div>

          <p className="mt-1.5 font-sans text-xs text-[#E8E1D2]/65">
            For your privacy, medical disclosures remain only in memory for
            this session and are transmitted securely to authorized Secretariat
            Admins without being saved to browser storage.
          </p>

          <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 text-xs text-[#E8E1D2]/90">
            <input
              type="checkbox"
              checked={medHas}
              onChange={(e) => onMedHasChange(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-[#D5BD8B]"
            />
            <span>
              I have medical conditions, allergies, or emergency accommodations
              to disclose.
            </span>
          </label>

          <AnimatePresence initial={false}>
            {medHas && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
              >
                <label htmlFor="app-medical-details" className="sr-only">
                  Confidential medical details
                </label>
                <textarea
                  id="app-medical-details"
                  rows={3}
                  value={medDetails}
                  onChange={(e) => onMedDetailsChange(e.target.value)}
                  placeholder="Provide confidential details (visible only to authorized Secretariat Admins)..."
                  className={INPUT_CLS}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}

      {/* Bottom Step Navigation */}
      <div className="sticky bottom-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-[#B89A62]/25 bg-[#050E1C]/95 px-1 pt-4 pb-2 backdrop-blur-sm sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-5 sm:pb-0 sm:backdrop-blur-none safe-pb">
        <button
          type="button"
          onClick={onBack}
          className="atlas-tactile inline-flex min-h-[44px] items-center gap-2 border border-[#B89A62]/30 bg-[#040D1B] px-4 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/85 uppercase hover:border-[#83B5ED]/60 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{trackTitle} Questions</span>
        </button>

        <button
          type="button"
          disabled={!trackOpen || isUploading}
          onClick={onContinue}
          className="atlas-btn-gold inline-flex min-h-[44px] flex-1 items-center justify-center gap-2.5 bg-[#0D1E36] px-6 py-3 font-sans text-xs font-semibold tracking-[0.1em] text-[#F0DFB8] uppercase disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial"
        >
          <span>
            {isUploading ? 'Waiting for Upload...' : 'Review Your Application'}
          </span>
          <ArrowRight className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
