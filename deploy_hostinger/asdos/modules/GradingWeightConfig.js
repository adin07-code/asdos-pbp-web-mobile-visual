/**
 * GradingWeightConfig.js
 * Panel pengaturan bobot persentase rubrik yang bisa diedit kapan saja
 * dengan validasi real-time Total = 100%, stepper, dan Reset ke Default (40/25/20/15).
 */

import { DEFAULT_WEIGHTS, RUBRIC_META, getWeightTotal, isWeightsValid } from './GradeCalculationHelper.js';

export function renderGradingWeightConfig(draftWeights, savedWeights) {
  const total = getWeightTotal(draftWeights);
  const valid = isWeightsValid(draftWeights);
  const isDirty = RUBRIC_META.some((m) => Number(draftWeights[m.key]) !== Number(savedWeights[m.key]));

  return `
    <div class="card weight-config-card">
      <div class="card-header-row">
        <div>
          <h3 class="card-title">Konfigurasi Bobot Persentase Rubrik</h3>
          <p class="card-sub">Ubah bobot tiap komponen penilaian. Seluruh nilai akhir, huruf mutu (A–E), grafik, CSV &amp; A4 otomatis dihitung ulang.</p>
        </div>
        <div class="weight-status-wrap">
          <span class="weight-total-pill tabular ${valid ? 'is-valid' : 'is-invalid'}" id="weightTotalPill">
            Total: ${total}% ${valid ? '✓ Valid' : '(Harus tepat 100%)'}
          </span>
        </div>
      </div>

      <div class="weight-grid">
        ${RUBRIC_META.map(
          (m) => `
          <div class="weight-item">
            <label for="wInput-${m.key}">${m.label}</label>
            <div class="stepper-box">
              <button type="button" class="step-btn" data-wstep="${m.key}" data-delta="-5" title="-5%">−</button>
              <input
                type="number"
                id="wInput-${m.key}"
                class="weight-num-input tabular"
                data-wkey="${m.key}"
                min="0"
                max="100"
                step="1"
                value="${draftWeights[m.key]}"
              />
              <span class="pct-suffix">%</span>
              <button type="button" class="step-btn" data-wstep="${m.key}" data-delta="5" title="+5%">+</button>
            </div>
          </div>`
        ).join('')}
      </div>

      ${
        !valid
          ? `<div class="alert-inline alert-danger" style="margin-top:12px;">
              Total bobot saat ini <strong>${total}%</strong> (${total < 100 ? `kurang ${(100 - total).toFixed(0)}%` : `kelebihan ${(total - 100).toFixed(0)}%`}). Sesuaikan hingga tepat <strong>100%</strong> untuk menyimpan.
            </div>`
          : ''
      }

      <div class="weight-actions">
        <button type="button" class="btn btn-outline btn-sm" id="btnResetWeights">
          ↺ Reset Default (40/25/20/15)
        </button>
        <div style="display:flex;align-items:center;gap:8px;">
          ${isDirty && valid ? '<span class="muted-sm">Perubahan belum disimpan</span>' : ''}
          <button type="button" class="btn btn-primary btn-sm" id="btnSaveWeights" ${!valid ? 'disabled' : ''}>
            Simpan &amp; Hitung Ulang Nilai
          </button>
        </div>
      </div>
    </div>
  `;
}

export function bindGradingWeightEvents(container, getDraft, setDraft, onSave, onReset) {
  container.querySelectorAll('.weight-num-input').forEach((inp) => {
    inp.addEventListener('input', () => {
      const k = inp.dataset.wkey;
      const val = Math.max(0, Math.min(100, Number(inp.value) || 0));
      const next = { ...getDraft(), [k]: val };
      setDraft(next, false);
    });
  });

  container.querySelectorAll('.step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.wstep;
      const delta = Number(btn.dataset.delta || 0);
      const cur = Number(getDraft()[k] || 0);
      const nextVal = Math.max(0, Math.min(100, cur + delta));
      const next = { ...getDraft(), [k]: nextVal };
      setDraft(next, true);
    });
  });

  const btnSave = container.querySelector('#btnSaveWeights');
  if (btnSave) btnSave.addEventListener('click', () => onSave(getDraft()));

  const btnReset = container.querySelector('#btnResetWeights');
  if (btnReset) btnReset.addEventListener('click', () => onReset({ ...DEFAULT_WEIGHTS }));
}
