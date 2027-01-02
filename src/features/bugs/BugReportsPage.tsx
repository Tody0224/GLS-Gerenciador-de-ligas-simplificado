import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bug,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useToastStore } from '../../store/useToastStore';

export type BugReportCategory =
  | 'visual'
  | 'batalha'
  | 'pve'
  | 'campeonatos'
  | 'equipes'
  | 'outro';

export interface BugReportItem {
  id: string;
  username: string;
  category: BugReportCategory;
  area: string;
  description: string;
  images: string[];
  status: string;
  createdAt: string;
}

const CATEGORY_OPTIONS: Array<{ id: BugReportCategory; label: string }> = [
  { id: 'visual', label: 'Visual' },
  { id: 'batalha', label: 'Batalha' },
  { id: 'pve', label: 'Torre PvE' },
  { id: 'campeonatos', label: 'Campeonatos' },
  { id: 'equipes', label: 'Equipes' },
  { id: 'outro', label: 'Outro' },
];

const CATEGORY_LABELS: Record<BugReportCategory, string> = {
  visual: 'Visual',
  batalha: 'Batalha',
  pve: 'Torre PvE',
  campeonatos: 'Campeonatos',
  equipes: 'Equipes',
  outro: 'Outro',
};

const MAX_IMAGES = 4;
const MAX_DATA_URL_LENGTH = 1_850_000;
const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;

function isSafeImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= 1_900_000 &&
    SAFE_IMAGE_DATA_URL_RE.test(value.trim())
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Não foi possível ler a imagem.'));
      }
    };
    reader.onerror = () => reject(new Error('Falha ao ler a imagem selecionada.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Formato de imagem não suportado.'));
    img.src = src;
  });
}

async function prepareBugImage(file: File): Promise<string> {
  const allowedMime = /^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type);
  if (!allowedMime) {
    throw new Error('Envie apenas imagens PNG, JPG, WEBP ou GIF.');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (file.type === 'image/gif') {
    if (rawDataUrl.length > MAX_DATA_URL_LENGTH || !isSafeImageDataUrl(rawDataUrl)) {
      throw new Error('O GIF excede o limite de tamanho permitido.');
    }
    return rawDataUrl;
  }

  const img = await loadImageElement(rawDataUrl);
  const maxEdge = 1440;
  const largestEdge = Math.max(img.width, img.height);
  const needsResize = largestEdge > maxEdge || rawDataUrl.length > MAX_DATA_URL_LENGTH;

  if (!needsResize && isSafeImageDataUrl(rawDataUrl)) {
    return rawDataUrl;
  }

  const scale = largestEdge > maxEdge ? maxEdge / largestEdge : 1;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível processar a imagem.');
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  for (const quality of [0.88, 0.74, 0.58]) {
    const encoded = canvas.toDataURL('image/webp', quality);
    if (encoded.length <= MAX_DATA_URL_LENGTH && isSafeImageDataUrl(encoded)) {
      return encoded;
    }
  }

  const fallbackPng = canvas.toDataURL('image/png');
  if (fallbackPng.length <= MAX_DATA_URL_LENGTH && isSafeImageDataUrl(fallbackPng)) {
    return fallbackPng;
  }

  throw new Error('A imagem ficou grande demais mesmo após otimização.');
}

function formatReportDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Agora';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export const BugReportsPage: React.FC = () => {
  const session = useAuthStore((s) => s.session);
  const pushToast = useToastStore((s) => s.pushToast);

  const [category, setCategory] = useState<BugReportCategory>('batalha');
  const [area, setArea] = useState('');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessingImages, setIsProcessingImages] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [reports, setReports] = useState<BugReportItem[]>([]);
  const [isLoadingReports, setIsLoadingReports] = useState(true);
  const [filterCategory, setFilterCategory] = useState<BugReportCategory | 'todos'>('todos');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadReports = useCallback(async () => {
    setIsLoadingReports(true);
    try {
      const response = await fetch('/api/bug-reports', { cache: 'no-store' });
      const data = await response.json().catch(() => null);
      if (response.ok && data?.ok && Array.isArray(data.reports)) {
        setReports(data.reports);
      }
    } catch {
      // Falha silenciosa na atualização da lista
    } finally {
      setIsLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    if (!lightboxImage) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxImage]);

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      const availableSlots = MAX_IMAGES - images.length;
      if (availableSlots <= 0) {
        pushToast({
          variant: 'warning',
          title: 'Limite de imagens atingido',
          description: `Você pode anexar até ${MAX_IMAGES} imagens por relato.`,
        });
        return;
      }

      setIsProcessingImages(true);
      setSubmitError(null);
      try {
        const nextImages: string[] = [];
        for (const file of incoming.slice(0, availableSlots)) {
          const prepared = await prepareBugImage(file);
          nextImages.push(prepared);
        }
        setImages((prev) => [...prev, ...nextImages].slice(0, MAX_IMAGES));
        if (incoming.length > availableSlots) {
          pushToast({
            variant: 'info',
            title: 'Algumas imagens ficaram de fora',
            description: `O máximo permitido é de ${MAX_IMAGES} imagens por relato.`,
          });
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Não foi possível anexar uma das imagens.';
        setSubmitError(msg);
      } finally {
        setIsProcessingImages(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [images.length, pushToast]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const pastedFiles: File[] = [];
      for (const item of Array.from(e.clipboardData.items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) pastedFiles.push(file);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        void handleFiles(pastedFiles);
      }
    },
    [handleFiles]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedDescription = description.trim();
    if (trimmedDescription.length < 8) {
      setSubmitError('Descreva o problema com pelo menos 8 caracteres.');
      return;
    }

    setIsSubmitting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (session?.token) {
        headers.Authorization = `Bearer ${session.token}`;
      }

      const response = await fetch('/api/bug-reports', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          category,
          area: area.trim(),
          description: trimmedDescription,
          images,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok || !data.report) {
        setSubmitError(data?.error || 'Não foi possível enviar seu relato agora.');
        return;
      }

      setReports((prev) => [data.report as BugReportItem, ...prev]);
      setArea('');
      setDescription('');
      setImages([]);
      pushToast({
        variant: 'success',
        title: 'Relato enviado',
        description: 'Obrigado por ajudar a melhorar a plataforma.',
      });
    } catch {
      setSubmitError('Não foi possível concluir o envio. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredReports = useMemo(() => {
    if (filterCategory === 'todos') return reports;
    return reports.filter((r) => r.category === filterCategory);
  }, [reports, filterCategory]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto pr-0.5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#28313C] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#38C8E8]/40 bg-[#11151B] text-[#38C8E8]">
            <Bug className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-[#F0F2F5]">
              Reportar Bugs
            </h1>
            <p className="text-xs text-[#8793A1]">
              Descreva o problema encontrado e anexe capturas de tela para análise.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#8793A1]">
          <span className="font-mono tabular-nums text-[#F0F2F5]">
            {reports.length}
          </span>
          <span>relatos registrados</span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[440px_1fr]">
        <section
          aria-label="Formulário de relato de bug"
          className="flex flex-col rounded-sm border border-[#28313C] bg-[#11151B] p-4"
        >
          <div className="mb-3 flex items-center justify-between border-b border-[#28313C] pb-2.5">
            <h2 className="text-sm font-semibold text-[#F0F2F5]">Novo Relato</h2>
            <span className="font-mono text-[11px] text-[#8793A1]">
              {session?.username && !session.isGuest ? session.username : 'Convidado'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-3.5">
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#8793A1]">
                Área do problema
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {CATEGORY_OPTIONS.map((opt) => {
                  const active = category === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCategory(opt.id)}
                      className={`rounded-sm border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'border-[#38C8E8] bg-[#1A2029] text-[#F0F2F5]'
                          : 'border-[#28313C] bg-[#080A0E] text-[#8793A1] hover:border-[#3A4656] hover:text-[#F0F2F5]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="bug-area-input"
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-[#8793A1]"
              >
                Onde aconteceu (opcional)
              </label>
              <input
                id="bug-area-input"
                type="text"
                maxLength={80}
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Ex.: Andar 12 da Torre, Sala de Batalha, Equipes..."
                className="w-full rounded-sm border border-[#28313C] bg-[#080A0E] px-3 py-2 text-xs text-[#F0F2F5] placeholder-[#5B6673] focus:border-[#38C8E8] focus:outline-none"
              />
            </div>

            <div className="flex flex-1 flex-col">
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="bug-description-input"
                  className="text-[11px] font-medium uppercase tracking-wider text-[#8793A1]"
                >
                  O que aconteceu
                </label>
                <span className="font-mono text-[11px] tabular-nums text-[#8793A1]">
                  {description.trim().length}/3000
                </span>
              </div>
              <textarea
                id="bug-description-input"
                rows={5}
                maxLength={3000}
                value={description}
                onPaste={handlePaste}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (submitError) setSubmitError(null);
                }}
                placeholder="Conte passo a passo o que você fez e o comportamento inesperado. Dica: você também pode colar prints (Ctrl+V) aqui."
                className="min-h-[118px] w-full flex-1 resize-y rounded-sm border border-[#28313C] bg-[#080A0E] px-3 py-2 text-xs leading-relaxed text-[#F0F2F5] placeholder-[#5B6673] focus:border-[#38C8E8] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#8793A1]">
                  Capturas de tela (opcional)
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#8793A1]">
                  {images.length}/{MAX_IMAGES}
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files.length > 0) {
                    void handleFiles(e.dataTransfer.files);
                  }
                }}
                className={`rounded-sm border border-dashed p-3 text-center transition-colors ${
                  isDragging
                    ? 'border-[#38C8E8] bg-[#1A2029]'
                    : 'border-[#28313C] bg-[#080A0E] hover:border-[#3A4656]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  aria-label="Selecionar imagens do bug"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      void handleFiles(e.target.files);
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={isProcessingImages || images.length >= MAX_IMAGES}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-sm border border-[#28313C] bg-[#11151B] px-3 py-1.5 text-xs font-medium text-[#F0F2F5] transition-colors hover:border-[#38C8E8]/60 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isProcessingImages ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#38C8E8]" />
                  ) : (
                    <ImagePlus className="h-3.5 w-3.5 text-[#38C8E8]" />
                  )}
                  <span>
                    {isProcessingImages
                      ? 'Processando...'
                      : 'Anexar imagens (PNG, JPG, WEBP, GIF)'}
                  </span>
                </button>
                <p className="mt-1.5 text-[11px] text-[#8793A1]">
                  Arraste imagens para cá ou cole uma captura com Ctrl+V.
                </p>
              </div>

              {images.length > 0 && (
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {images.map((img, idx) => (
                    <div
                      key={`${idx}-${img.slice(0, 24)}`}
                      className="group relative aspect-square overflow-hidden rounded-sm border border-[#28313C] bg-[#080A0E]"
                    >
                      <img
                        src={img}
                        alt={`Captura anexada ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                        }
                        aria-label={`Remover imagem ${idx + 1}`}
                        className="absolute right-1 top-1 rounded-sm bg-[#080A0E]/85 p-1 text-[#F0F2F5] hover:bg-rose-950 hover:text-rose-200"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {submitError && (
              <div className="rounded-sm border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || isProcessingImages}
              className="mt-auto inline-flex items-center justify-center gap-2 rounded-sm bg-[#38C8E8] px-4 py-2 text-xs font-semibold text-[#080A0E] transition-colors hover:bg-[#5cd4ef] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{isSubmitting ? 'Enviando relato...' : 'Enviar Relato'}</span>
            </button>
          </form>
        </section>

        <section
          aria-label="Lista de relatos enviados"
          className="flex min-h-[360px] flex-col rounded-sm border border-[#28313C] bg-[#11151B] p-4"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#28313C] pb-2.5">
            <h2 className="text-sm font-semibold text-[#F0F2F5]">Relatos Recentes</h2>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setFilterCategory('todos')}
                className={`rounded-sm border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  filterCategory === 'todos'
                    ? 'border-[#38C8E8] bg-[#1A2029] text-[#F0F2F5]'
                    : 'border-[#28313C] bg-[#080A0E] text-[#8793A1] hover:text-[#F0F2F5]'
                }`}
              >
                Todos
              </button>
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterCategory(opt.id)}
                  className={`rounded-sm border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    filterCategory === opt.id
                      ? 'border-[#38C8E8] bg-[#1A2029] text-[#F0F2F5]'
                      : 'border-[#28313C] bg-[#080A0E] text-[#8793A1] hover:text-[#F0F2F5]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => void loadReports()}
                title="Atualizar relatos"
                aria-label="Atualizar relatos"
                className="ml-1 rounded-sm border border-[#28313C] bg-[#080A0E] p-1.5 text-[#8793A1] transition-colors hover:border-[#38C8E8]/60 hover:text-[#F0F2F5]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoadingReports ? 'animate-spin text-[#38C8E8]' : ''}`}
                />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
            {isLoadingReports && reports.length === 0 ? (
              <div className="flex h-40 items-center justify-center text-xs text-[#8793A1]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#38C8E8]" />
                Carregando relatos...
              </div>
            ) : filteredReports.length === 0 ? (
              <div className="flex h-40 flex-col items-center justify-center rounded-sm border border-[#28313C] bg-[#080A0E] px-4 text-center">
                <CheckCircle2 className="mb-2 h-5 w-5 text-[#38C8E8]" />
                <p className="text-xs font-medium text-[#F0F2F5]">
                  Nenhum relato nesta categoria ainda.
                </p>
                <p className="mt-1 text-[11px] text-[#8793A1]">
                  Se encontrar qualquer falha, use o formulário ao lado para avisar.
                </p>
              </div>
            ) : (
              filteredReports.map((report) => {
                const safeImages = (report.images || []).filter(isSafeImageDataUrl);
                return (
                  <article
                    key={report.id}
                    className="rounded-sm border border-[#28313C] bg-[#080A0E] p-3"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-sm border border-[#38C8E8]/40 bg-[#1A2029] px-2 py-0.5 text-[11px] font-medium text-[#38C8E8]">
                          {CATEGORY_LABELS[report.category] || 'Outro'}
                        </span>
                        {report.area && (
                          <span className="rounded-sm border border-[#28313C] bg-[#11151B] px-2 py-0.5 text-[11px] text-[#C3CCD6]">
                            {report.area}
                          </span>
                        )}
                        <span className="rounded-sm border border-emerald-500/30 bg-emerald-950/30 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                          Recebido
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px] text-[#8793A1]">
                        <span className="text-[#C3CCD6]">{report.username}</span>
                        <span>•</span>
                        <span className="tabular-nums">
                          {formatReportDate(report.createdAt)}
                        </span>
                      </div>
                    </div>

                    <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#F0F2F5]">
                      {report.description}
                    </p>

                    {safeImages.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {safeImages.map((img, idx) => (
                          <button
                            key={`${report.id}-img-${idx}`}
                            type="button"
                            onClick={() => setLightboxImage(img)}
                            className="group relative h-20 w-28 overflow-hidden rounded-sm border border-[#28313C] bg-[#11151B]"
                          >
                            <img
                              src={img}
                              alt={`Anexo ${idx + 1} do relato`}
                              className="h-full w-full object-cover transition-transform group-hover:scale-105"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-[#080A0E]/50 opacity-0 transition-opacity group-hover:opacity-100">
                              <ZoomIn className="h-4 w-4 text-[#F0F2F5]" />
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>

      {lightboxImage && isSafeImageDataUrl(lightboxImage) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualização da imagem anexada"
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] max-w-[92vw] rounded-sm border border-[#28313C] bg-[#11151B] p-2"
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Fechar visualização"
              className="absolute right-3 top-3 rounded-sm border border-[#28313C] bg-[#080A0E]/90 p-1.5 text-[#F0F2F5] hover:border-[#38C8E8]"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxImage}
              alt="Captura ampliada do relato"
              className="max-h-[84vh] max-w-[88vw] rounded-sm object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
