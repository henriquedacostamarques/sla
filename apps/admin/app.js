const state = {
  apiBaseUrl: "http://localhost:4000",
  tenantId: "",
  activeProfileId: "",
  selectedReviewDocumentId: "",
  selectedVisionReviewItemId: "",
  overview: null,
  profiles: [],
  rulesets: [],
  documents: [],
  reviewQueue: [],
  visionReviewQueue: [],
  selections: [],
  alerts: [],
  runs: [],
  auditEvents: [],
};

const elements = {
  apiBaseUrl: document.querySelector("#apiBaseUrl"),
  tenantId: document.querySelector("#tenantId"),
  tenantName: document.querySelector("#tenantName"),
  tenantCreatedAt: document.querySelector("#tenantCreatedAt"),
  profileCount: document.querySelector("#profileCount"),
  lastRefreshAt: document.querySelector("#lastRefreshAt"),
  statusMessage: document.querySelector("#statusMessage"),
  profileSelect: document.querySelector("#profileSelect"),
  profileCards: document.querySelector("#profileCards"),
  protocolDocuments: document.querySelector("#protocolDocuments"),
  protocolRulesets: document.querySelector("#protocolRulesets"),
  reviewQueue: document.querySelector("#reviewQueue"),
  reviewTargetHint: document.querySelector("#reviewTargetHint"),
  visionReviewQueue: document.querySelector("#visionReviewQueue"),
  visionReviewTargetHint: document.querySelector("#visionReviewTargetHint"),
  alertsList: document.querySelector("#alertsList"),
  runsList: document.querySelector("#runsList"),
  auditList: document.querySelector("#auditList"),
  actionOutput: document.querySelector("#actionOutput"),
  profilesHint: document.querySelector("#profilesHint"),
  connectDemoButton: document.querySelector("#connectDemoButton"),
  refreshButton: document.querySelector("#refreshButton"),
  createProfileForm: document.querySelector("#createProfileForm"),
  protocolSelectionForm: document.querySelector("#protocolSelectionForm"),
  protocolUploadForm: document.querySelector("#protocolUploadForm"),
  protocolReviewForm: document.querySelector("#protocolReviewForm"),
  visionReviewForm: document.querySelector("#visionReviewForm"),
  generateScriptButton: document.querySelector("#generateScriptButton"),
  generateShoppingButton: document.querySelector("#generateShoppingButton"),
  coreMethodSelect: document.querySelector("#coreMethodSelect"),
  detoxLayerSelect: document.querySelector("#detoxLayerSelect"),
  biohackLayerSelect: document.querySelector("#biohackLayerSelect"),
  reviewLayerOverride: document.querySelector("#reviewLayerOverride"),
  reviewReason: document.querySelector("#reviewReason"),
  reviewTextOverride: document.querySelector("#reviewTextOverride"),
  approveReviewButton: document.querySelector("#approveReviewButton"),
  rejectReviewButton: document.querySelector("#rejectReviewButton"),
  visionReviewReason: document.querySelector("#visionReviewReason"),
  visionReviewOverrideJson: document.querySelector("#visionReviewOverrideJson"),
  approveVisionReviewButton: document.querySelector("#approveVisionReviewButton"),
  rejectVisionReviewButton: document.querySelector("#rejectVisionReviewButton"),
};

const layerLabels = {
  core_method: "Core Method",
  detox_layer: "Detox Layer",
  biohack_layer: "Biohack Layer",
};

function nowLabel() {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date());
}

function setStatus(message, tone = "ok") {
  elements.statusMessage.textContent = message;
  elements.statusMessage.className =
    tone === "error" ? "status-error" : tone === "warn" ? "status-warn" : "status-ok";
  elements.lastRefreshAt.textContent = nowLabel();
}

function setBusy(isBusy) {
  for (const button of [
    elements.connectDemoButton,
    elements.refreshButton,
    elements.generateScriptButton,
    elements.generateShoppingButton,
    elements.approveReviewButton,
    elements.rejectReviewButton,
    elements.approveVisionReviewButton,
    elements.rejectVisionReviewButton,
  ]) {
    button.disabled = isBusy;
  }
}

async function apiFetch(path, options = {}) {
  const response = await fetch(`${state.apiBaseUrl}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
    ...options,
  });

  if (!response.ok) {
    const errorPayload = await response.json().catch(() => ({}));
    throw new Error(errorPayload.message ?? `Falha na chamada ${path}`);
  }

  return response.json();
}

function relationshipLabel(value) {
  return {
    self: "Titular",
    spouse: "Conjuge",
    child: "Filho(a)",
    parent: "Pai/Mae",
    other: "Outro",
  }[value] ?? value;
}

function emptyState(text) {
  const node = document.createElement("div");
  node.className = "empty-state";
  node.textContent = text;
  return node;
}

function renderItems(container, items, renderer, emptyText) {
  container.innerHTML = "";
  if (!items.length) {
    container.appendChild(emptyState(emptyText));
    return;
  }
  for (const item of items) {
    container.appendChild(renderer(item));
  }
}

function createCard(innerHtml, className = "item-card") {
  const card = document.createElement("div");
  card.className = className;
  card.innerHTML = innerHtml;
  return card;
}

function renderProfileCard(profile) {
  return createCard(`
    <strong>${profile.name}</strong>
    <div>${relationshipLabel(profile.relationship)} · ${profile.age_years} anos</div>
    <div class="meta">
      <span>${profile.id}</span>
      <span>${new Date(profile.created_at).toLocaleString("pt-BR")}</span>
    </div>
  `);
}

function renderDocumentCard(documentRecord) {
  return createCard(`
    <strong>${documentRecord.file_name}</strong>
    <div>${layerLabels[documentRecord.layer] ?? documentRecord.layer} · status ${documentRecord.status}</div>
    <div class="meta">
      <span>${documentRecord.content_type}</span>
      <span>${new Date(documentRecord.created_at).toLocaleString("pt-BR")}</span>
    </div>
    ${documentRecord.reason ? `<div class="meta"><span>motivo: ${documentRecord.reason}</span></div>` : ""}
    ${documentRecord.derived_ruleset_id ? `<div class="meta"><span>ruleset ${documentRecord.derived_ruleset_id}</span></div>` : ""}
  `);
}

function renderRulesetCard(ruleset) {
  const supplements = ruleset.constraints.supplement_rules.length;
  const safetyFlags = ruleset.constraints.safety_flags.length;
  return createCard(`
    <strong>${ruleset.name}</strong>
    <div>${layerLabels[ruleset.layer] ?? ruleset.layer} · v${ruleset.version}</div>
    <div>${ruleset.summary}</div>
    <div class="meta">
      <span>slug ${ruleset.slug}</span>
      <span>${supplements} suplementos</span>
      <span>${safetyFlags} flags</span>
    </div>
  `);
}

function renderAlertCard(alert) {
  return createCard(`
    <strong>${alert.title}</strong>
    <div>${alert.message}</div>
    <div class="meta">
      <span>${alert.severity}</span>
      <span>${alert.source}</span>
      <span>${new Date(alert.created_at).toLocaleString("pt-BR")}</span>
    </div>
  `);
}

function renderRunCard(run) {
  const flags = Array.isArray(run.output_json?.confidence_flags)
    ? run.output_json.confidence_flags.length
    : 0;
  return createCard(`
    <strong>${new Date(run.created_at).toLocaleString("pt-BR")}</strong>
    <div>${run.output_json?.training_adjustment?.adjusted ?? "sem ajuste"} · ${flags} flags de confianca</div>
    <div class="meta">
      <span>${run.id}</span>
      <span>${run.output_json?.hydration_target?.target_ml ?? 0} ml</span>
    </div>
  `);
}

function renderAuditCard(event) {
  return createCard(`
    <strong>${event.entity_type}</strong>
    <div>${event.action}</div>
    <div class="meta">
      <span>${event.entity_id ?? "sem entidade"}</span>
      <span>${new Date(event.created_at).toLocaleString("pt-BR")}</span>
    </div>
  `);
}

function renderReviewQueueCard(documentRecord) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `item-card item-button${documentRecord.id === state.selectedReviewDocumentId ? " selected" : ""}`;
  button.innerHTML = `
    <strong>${documentRecord.file_name}</strong>
    <div>${documentRecord.profile_name} · ${layerLabels[documentRecord.layer] ?? documentRecord.layer}</div>
    <div class="meta">
      <span>status ${documentRecord.status}</span>
      <span>${new Date(documentRecord.created_at).toLocaleString("pt-BR")}</span>
    </div>
    <div class="meta"><span>${documentRecord.reason}</span></div>
  `;
  button.addEventListener("click", () => {
    state.selectedReviewDocumentId = documentRecord.id;
    syncReviewForm();
    renderAll();
  });
  return button;
}

function renderVisionReviewQueueCard(reviewItem) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `item-card item-button${reviewItem.id === state.selectedVisionReviewItemId ? " selected" : ""}`;
  button.innerHTML = `
    <strong>${reviewItem.asset_type}</strong>
    <div>${reviewItem.profile_name} · status ${reviewItem.status}</div>
    <div class="meta">
      <span>${Math.round((reviewItem.confidence_score ?? 0) * 100)}% confianca</span>
      <span>${new Date(reviewItem.created_at).toLocaleString("pt-BR")}</span>
    </div>
    <div class="meta"><span>${reviewItem.reason}</span></div>
  `;
  button.addEventListener("click", () => {
    state.selectedVisionReviewItemId = reviewItem.id;
    syncVisionReviewForm();
    renderAll();
  });
  return button;
}

function updateProfileSelect() {
  const previousValue = state.activeProfileId;
  elements.profileSelect.innerHTML = "";

  for (const profile of state.profiles) {
    const option = document.createElement("option");
    option.value = profile.id;
    option.textContent = `${profile.name} · ${relationshipLabel(profile.relationship)}`;
    elements.profileSelect.appendChild(option);
  }

  state.activeProfileId =
    state.profiles.find((profile) => profile.id === previousValue)?.id ??
    state.profiles[0]?.id ??
    "";
  elements.profileSelect.value = state.activeProfileId;
  elements.profilesHint.textContent = state.activeProfileId ? "perfil conectado" : "nenhum perfil";
}

function updateLayerSelect(selectElement, layer) {
  const rulesets = state.rulesets.filter((item) => item.layer === layer);
  const activeSelection = state.selections.find((item) => item.layer === layer && item.enabled);
  selectElement.innerHTML = "";

  const disabledOption = document.createElement("option");
  disabledOption.value = "";
  disabledOption.textContent = "Desativado";
  selectElement.appendChild(disabledOption);

  for (const ruleset of rulesets) {
    const option = document.createElement("option");
    option.value = ruleset.id;
    option.textContent = `${ruleset.name} · v${ruleset.version}`;
    selectElement.appendChild(option);
  }

  selectElement.value = activeSelection?.ruleset_id ?? "";
}

function syncReviewForm() {
  const selected = state.reviewQueue.find((item) => item.id === state.selectedReviewDocumentId);
  elements.reviewTargetHint.textContent = selected
    ? `${selected.profile_name} · ${selected.file_name}`
    : "selecione um documento";

  if (!selected) {
    elements.reviewLayerOverride.value = "";
    elements.reviewReason.value = "Aprovado apos revisao humana.";
    elements.reviewTextOverride.value = "";
    return;
  }

  elements.reviewLayerOverride.value = "";
  elements.reviewReason.value =
    selected.status === "ambiguous"
      ? "Aprovado apos revisao humana e estruturação guiada."
      : "Documento revisado manualmente.";
  elements.reviewTextOverride.value = selected.sanitized_text || selected.raw_text || "";
}

function syncVisionReviewForm() {
  const selected = state.visionReviewQueue.find((item) => item.id === state.selectedVisionReviewItemId);
  elements.visionReviewTargetHint.textContent = selected
    ? `${selected.profile_name} · ${selected.asset_type}`
    : "selecione uma extracao";

  if (!selected) {
    elements.visionReviewReason.value = "Extracao aprovada apos revisao humana.";
    elements.visionReviewOverrideJson.value = "";
    return;
  }

  elements.visionReviewReason.value =
    selected.asset_type === "meal_photo"
      ? "Analise visual aprovada apos revisao humana."
      : "Extracao aprovada apos revisao humana.";
  elements.visionReviewOverrideJson.value = JSON.stringify(selected.extracted_result, null, 2);
}

function renderAll() {
  elements.apiBaseUrl.value = state.apiBaseUrl;
  elements.tenantId.value = state.tenantId;
  elements.tenantName.textContent = state.overview?.tenant?.name ?? "—";
  elements.tenantCreatedAt.textContent = state.overview?.tenant?.created_at
    ? `desde ${new Date(state.overview.tenant.created_at).toLocaleDateString("pt-BR")}`
    : "—";
  elements.profileCount.textContent = String(state.profiles.length);

  renderItems(elements.profileCards, state.profiles, renderProfileCard, "Nenhum perfil carregado.");
  renderItems(elements.protocolDocuments, state.documents, renderDocumentCard, "Nenhum documento carregado.");
  renderItems(elements.protocolRulesets, state.rulesets, renderRulesetCard, "Nenhum ruleset disponivel.");
  renderItems(elements.reviewQueue, state.reviewQueue, renderReviewQueueCard, "Nenhum documento aguardando revisao.");
  renderItems(elements.visionReviewQueue, state.visionReviewQueue, renderVisionReviewQueueCard, "Nenhuma extracao aguardando revisao.");
  renderItems(elements.alertsList, state.alerts, renderAlertCard, "Nenhum alerta para este perfil.");
  renderItems(elements.runsList, state.runs, renderRunCard, "Nenhuma execucao registrada.");
  renderItems(elements.auditList, state.auditEvents, renderAuditCard, "Nenhum evento de auditoria ainda.");

  updateLayerSelect(elements.coreMethodSelect, "core_method");
  updateLayerSelect(elements.detoxLayerSelect, "detox_layer");
  updateLayerSelect(elements.biohackLayerSelect, "biohack_layer");
}

async function loadTenantData() {
  if (!state.tenantId) {
    throw new Error("Defina um tenant antes de carregar os dados.");
  }

  const [overview, profiles, reviewQueue, visionReviewQueue] = await Promise.all([
    apiFetch(`/v1/tenants/${state.tenantId}/overview`),
    apiFetch(`/v1/tenants/${state.tenantId}/profiles`),
    apiFetch(`/v1/tenants/${state.tenantId}/protocol-review-queue`),
    apiFetch(`/v1/tenants/${state.tenantId}/vision-review-queue`),
  ]);

  state.overview = overview;
  state.profiles = profiles;
  state.reviewQueue = reviewQueue;
  state.visionReviewQueue = visionReviewQueue;
  if (!state.reviewQueue.some((item) => item.id === state.selectedReviewDocumentId)) {
    state.selectedReviewDocumentId = state.reviewQueue[0]?.id ?? "";
  }
  if (!state.visionReviewQueue.some((item) => item.id === state.selectedVisionReviewItemId)) {
    state.selectedVisionReviewItemId = state.visionReviewQueue[0]?.id ?? "";
  }
  updateProfileSelect();
  syncReviewForm();
  syncVisionReviewForm();
}

async function loadProfileData() {
  if (!state.tenantId || !state.activeProfileId) {
    return;
  }

  const query = `tenant_id=${encodeURIComponent(state.tenantId)}&profile_id=${encodeURIComponent(state.activeProfileId)}`;
  const [documents, rulesets, alerts, runs, auditEvents, selections] = await Promise.all([
    apiFetch(`/v1/protocols/documents?${query}`),
    apiFetch(`/v1/protocols/rulesets?${query}`),
    apiFetch(`/v1/alerts?${query}`),
    apiFetch(`/v1/recommendation-runs?${query}`),
    apiFetch(`/v1/audit-events?${query}`),
    apiFetch(`/v1/profiles/${state.activeProfileId}/protocol-selections?tenant_id=${encodeURIComponent(state.tenantId)}`),
  ]);

  state.documents = documents;
  state.rulesets = rulesets;
  state.alerts = alerts;
  state.runs = runs;
  state.auditEvents = auditEvents;
  state.selections = selections;
}

async function refreshAll() {
  setBusy(true);
  try {
    state.apiBaseUrl = elements.apiBaseUrl.value.trim().replace(/\/$/, "");
    state.tenantId = elements.tenantId.value.trim();
    await loadTenantData();
    await loadProfileData();
    renderAll();
    setStatus("Painel sincronizado com sucesso.");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function connectDemo() {
  setBusy(true);
  try {
    state.apiBaseUrl = elements.apiBaseUrl.value.trim().replace(/\/$/, "");
    const health = await apiFetch("/v1/health");
    state.tenantId = health.demo_tenant_id;
    elements.tenantId.value = state.tenantId;
    await loadTenantData();
    state.activeProfileId = health.demo_profile_id;
    updateProfileSelect();
    await loadProfileData();
    renderAll();
    setStatus("Demo conectado e carregado.");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function createProfile(event) {
  event.preventDefault();
  if (!state.tenantId) {
    setStatus("Conecte um tenant antes de criar perfil.", "warn");
    return;
  }

  const name = document.querySelector("#profileName").value.trim();
  const relationship = document.querySelector("#profileRelationship").value;
  const ageYears = Number(document.querySelector("#profileAge").value);

  setBusy(true);
  try {
    await apiFetch("/v1/profiles", {
      method: "POST",
      body: JSON.stringify({
        tenant_id: state.tenantId,
        name,
        relationship,
        age_years: ageYears,
      }),
    });
    await refreshAll();
    event.target.reset();
    document.querySelector("#profileRelationship").value = "self";
    document.querySelector("#profileAge").value = "30";
    setStatus("Perfil criado com sucesso.");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function saveProtocolSelections(event) {
  event.preventDefault();
  if (!state.tenantId || !state.activeProfileId) {
    setStatus("Selecione um perfil antes de salvar as camadas.", "warn");
    return;
  }

  setBusy(true);
  try {
    const payloads = [
      ["core_method", elements.coreMethodSelect.value],
      ["detox_layer", elements.detoxLayerSelect.value],
      ["biohack_layer", elements.biohackLayerSelect.value],
    ];

    await Promise.all(
      payloads.map(([layer, rulesetId]) =>
        apiFetch(`/v1/profiles/${state.activeProfileId}/protocol-selections/${layer}`, {
          method: "PUT",
          body: JSON.stringify({
            tenant_id: state.tenantId,
            ruleset_id: rulesetId || undefined,
            enabled: Boolean(rulesetId),
          }),
        }),
      ),
    );

    await refreshAll();
    setStatus("Selecao de camadas atualizada.");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function uploadProtocol(event) {
  event.preventDefault();
  if (!state.tenantId || !state.activeProfileId) {
    setStatus("Selecione um perfil antes do upload.", "warn");
    return;
  }

  const layer = document.querySelector("#protocolLayer").value;
  const fileName = document.querySelector("#protocolFileName").value.trim();
  const rawText = document.querySelector("#protocolRawText").value.trim();

  setBusy(true);
  try {
    const response = await apiFetch("/v1/protocols/documents", {
      method: "POST",
      body: JSON.stringify({
        tenant_id: state.tenantId,
        profile_id: state.activeProfileId,
        layer,
        file_name: fileName,
        content_type: "text/plain",
        raw_text: rawText,
      }),
    });

    elements.actionOutput.textContent = JSON.stringify(response, null, 2);
    await refreshAll();
    setStatus("Protocolo enviado para validacao.");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function submitReview(action) {
  if (!state.tenantId || !state.selectedReviewDocumentId) {
    setStatus("Escolha um documento da fila antes de revisar.", "warn");
    return;
  }

  const selected = state.reviewQueue.find((item) => item.id === state.selectedReviewDocumentId);
  if (!selected) {
    setStatus("Documento selecionado nao foi encontrado.", "warn");
    return;
  }

  setBusy(true);
  try {
    const response = await apiFetch(`/v1/protocols/documents/${selected.id}/review`, {
      method: "POST",
      body: JSON.stringify({
        tenant_id: selected.tenant_id,
        profile_id: selected.profile_id,
        action,
        review_reason: elements.reviewReason.value.trim(),
        sanitized_text_override: elements.reviewTextOverride.value.trim() || undefined,
        layer_override: elements.reviewLayerOverride.value || undefined,
      }),
    });

    elements.actionOutput.textContent = JSON.stringify(response, null, 2);
    if (selected.profile_id !== state.activeProfileId) {
      state.activeProfileId = selected.profile_id;
    }
    await refreshAll();
    setStatus(action === "approve" ? "Documento aprovado." : "Documento rejeitado.", action === "approve" ? "ok" : "warn");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function submitVisionReview(action) {
  if (!state.tenantId || !state.selectedVisionReviewItemId) {
    setStatus("Escolha uma extracao visual antes de revisar.", "warn");
    return;
  }

  const selected = state.visionReviewQueue.find((item) => item.id === state.selectedVisionReviewItemId);
  if (!selected) {
    setStatus("Extracao visual selecionada nao foi encontrada.", "warn");
    return;
  }

  let overrideResult;
  const overrideText = elements.visionReviewOverrideJson.value.trim();
  if (overrideText) {
    try {
      overrideResult = JSON.parse(overrideText);
    } catch (_error) {
      setStatus("Override JSON invalido para revisao visual.", "error");
      return;
    }
  }

  setBusy(true);
  try {
    const response = await apiFetch(`/v1/vision/review-items/${selected.id}/review`, {
      method: "POST",
      body: JSON.stringify({
        tenant_id: selected.tenant_id,
        profile_id: selected.profile_id,
        action,
        review_reason: elements.visionReviewReason.value.trim(),
        override_result: action === "approve" ? overrideResult : undefined,
      }),
    });

    elements.actionOutput.textContent = JSON.stringify(response, null, 2);
    if (selected.profile_id !== state.activeProfileId) {
      state.activeProfileId = selected.profile_id;
    }
    await refreshAll();
    setStatus(action === "approve" ? "Extracao visual aprovada." : "Extracao visual rejeitada.", action === "approve" ? "ok" : "warn");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function runAction(path, emptyLabel) {
  if (!state.tenantId || !state.activeProfileId) {
    setStatus("Selecione um perfil antes de rodar a acao.", "warn");
    return;
  }

  setBusy(true);
  elements.actionOutput.textContent = emptyLabel;
  try {
    const response = await apiFetch(path, {
      method: "POST",
      body: JSON.stringify({
        tenant_id: state.tenantId,
        profile_id: state.activeProfileId,
      }),
    });
    elements.actionOutput.textContent = JSON.stringify(response, null, 2);
    await refreshAll();
    setStatus("Acao executada com sucesso.");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    setBusy(false);
  }
}

elements.profileSelect.addEventListener("change", async (event) => {
  state.activeProfileId = event.target.value;
  await refreshAll();
});

elements.connectDemoButton.addEventListener("click", connectDemo);
elements.refreshButton.addEventListener("click", refreshAll);
elements.createProfileForm.addEventListener("submit", createProfile);
elements.protocolSelectionForm.addEventListener("submit", saveProtocolSelections);
elements.protocolUploadForm.addEventListener("submit", uploadProtocol);
elements.protocolReviewForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitReview("approve");
});
elements.rejectReviewButton.addEventListener("click", async () => {
  await submitReview("reject");
});
elements.visionReviewForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await submitVisionReview("approve");
});
elements.rejectVisionReviewButton.addEventListener("click", async () => {
  await submitVisionReview("reject");
});
elements.generateScriptButton.addEventListener("click", () =>
  runAction("/v1/consultations/daily-script", "Gerando script diario..."),
);
elements.generateShoppingButton.addEventListener("click", () =>
  runAction("/v1/consultations/shopping-list", "Gerando shopping list..."),
);

syncReviewForm();
syncVisionReviewForm();
renderAll();
