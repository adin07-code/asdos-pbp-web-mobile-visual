/**
 * ConfirmDeleteModal.js
 * Modal konfirmasi destruktif (hapus akun tunggal, hapus massal, hapus entitas, reset demo).
 * Menampilkan Nama, NIM/NIDN, Role, serta peringatan khusus bila menghapus akun yang sedang dipakai login.
 */

import { escapeHtml } from './GradeCalculationHelper.js';

export function renderConfirmDeleteModal(modalState) {
  if (!modalState || !modalState.open) return '';
  const { title, message, details = [], isSelfWarning = false, confirmLabel = 'Ya, Hapus Permanen', tone = 'danger' } = modalState;

  return `
    <div class="modal-backdrop" data-close-confirm></div>
    <div class="confirm-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="confirm-head">
        <div class="confirm-ico ${tone === 'danger' ? 'ico-danger' : 'ico-warn'}">${tone === 'danger' ? '🗑' : '↺'}</div>
        <div>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(message)}</p>
        </div>
      </div>

      ${
        details.length
          ? `<div class="confirm-meta">
              ${details.map((d) => `<div class="cm-line"><span>${escapeHtml(d.label)}</span><strong>${escapeHtml(d.value)}</strong></div>`).join('')}
            </div>`
          : ''
      }

      ${
        isSelfWarning
          ? `<div class="alert-inline alert-danger" style="margin-top:12px;">
              <strong>Peringatan Sesi Aktif:</strong> Anda akan menghapus akun yang sedang dipakai login saat ini. Setelah dihapus, sesi Anda akan otomatis keluar ke halaman Login.
            </div>`
          : ''
      }

      <div class="confirm-foot">
        <button type="button" class="btn btn-ghost" data-close-confirm>Batal</button>
        <button type="button" class="btn ${tone === 'danger' ? 'btn-danger-solid' : 'btn-primary'}" id="btnConfirmExecute">
          ${escapeHtml(confirmLabel)}
        </button>
      </div>
    </div>
  `;
}
