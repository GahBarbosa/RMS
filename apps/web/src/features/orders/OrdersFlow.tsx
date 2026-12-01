
"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  getDraftSnapshot,
  saveDraft,
  subscribeDraft,
} from "./draft-storage";
import { appendItem, isTabNumber, splitTotal, tabDigits } from "./order-rules";

import type {
  DraftItem,
  DraftModifier,
  DraftIngredient,
  OrderDraft,
  Product,
  RestaurantTable,
} from "./types";

import { getCatalog, getOpenTabs, getTables, verifyOpenTab, type OpenTab } from "./service-sessions.api";
import { confirmDraft } from "./confirm-draft";

type Step =
  | "tab"
  | "catalog"
  | "customize"
  | "split"
  | "table"
  | "review"
  | "done";

import { createProductConfiguration as emptyConfiguration, addonQuantity, type ProductConfiguration } from "./product-configuration";

const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);

export default function OrdersFlow({ draftId }: { draftId: string }) {
  const router = useRouter();

  const [step, setStep] = useState<Step>("tab");

  const [openTabs, setOpenTabs] = useState<OpenTab[]>();
  const [openTabsError, setOpenTabsError] = useState("");
  const [openTabsAttempt, setOpenTabsAttempt] = useState(0);
  const [tabInput, setTabInput] = useState("");
  const [currentTab, setCurrentTab] = useState<string | null>(null);

  const [category, setCategory] = useState("Todos");
  const [search, setSearch] = useState("");

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(
    null,
  );

  const [configuration, setConfiguration] =
    useState<ProductConfiguration>(emptyConfiguration());

  const [participantInput, setParticipantInput] = useState("");
  const [participants, setParticipants] = useState<string[]>([]);

  const [selectedTable, setSelectedTable] =
    useState<RestaurantTable | null>(null);

  const [error, setError] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [catalogError, setCatalogError] = useState("");
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const pendingConfirmation = useRef(false);
  const [confirming, setConfirming] = useState(false);
  const checkingTab = useRef(false);
  const [validatingTab, setValidatingTab] = useState(false);
  const [loadingTables, setLoadingTables] = useState(false);
  const tabField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step !== "table") return;
    let active = true;
    const timer = window.setInterval(() => { void getTables().then((data) => { if (active) setTables(data); }).catch(() => {}); }, 10000);
    return () => { active = false; window.clearInterval(timer); };
  }, [step]);

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    const refreshCatalog = () => {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      getCatalog(controller.signal).then((rows) => {
        if (!controller.signal.aborted) {
          setProducts(rows);
          setCatalogError("");
        }
      }).catch(() => {
        if (!controller.signal.aborted) setCatalogError("Não foi possível carregar o catálogo.");
      }).finally(() => { pending = false; });
    };
    refreshCatalog();
    const interval = window.setInterval(refreshCatalog, 15000);
    window.addEventListener("focus", refreshCatalog);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshCatalog);
    };
  }, [catalogAttempt]);

  useEffect(() => {
    if (step !== "tab") return;
    const controller = new AbortController();
    let pending = false;
    const load = async () => {
      if (pending) return;
      pending = true;
      try {
        const rows = await getOpenTabs(controller.signal);
        if (!controller.signal.aborted) { setOpenTabs(rows); setOpenTabsError(""); }
      } catch (cause) {
        if (!controller.signal.aborted) setOpenTabsError(cause instanceof Error ? cause.message : "Falha ao carregar comandas.");
      } finally { pending = false; }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    window.addEventListener("focus", load);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, [step, openTabsAttempt]);

  const draft = useSyncExternalStore(
    (callback) => subscribeDraft(draftId, callback),
    () => getDraftSnapshot(draftId),
    () => null,
  );

  const categories = useMemo(
    () => ["Todos", ...new Set(products.map((product) => product.category))],
    [products],
  );

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesCategory =
        category === "Todos" || product.category === category;

      const matchesSearch = product.name
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesCategory && matchesSearch;
    });
  }, [category, search, products]);

  const allItems = useMemo(
    () => draft?.tabs.flatMap((tab) => tab.items) ?? [],
    [draft],
  );

  const activeItems = allItems.filter(
    (item) => item.status !== "CANCELLED",
  );

  const draftTotal = activeItems.reduce(
    (total, item) =>
      total + item.unitPriceInCents * item.quantity,
    0,
  );

  const currentTabData = draft?.tabs.find(
    (tab) => tab.number === currentTab,
  );

  function updateDraft(updater: (current: OrderDraft) => OrderDraft) {
    const current = getDraftSnapshot(draftId);

    if (!current) return;

    saveDraft(updater(current));
  }

  async function checkTab(number: string, onSuccess: () => void) {
    if (checkingTab.current) return;
    checkingTab.current = true;
    setValidatingTab(true);
    setError("");
    try {
      await verifyOpenTab(number);
      onSuccess();
    } catch (error) {
      setError(error instanceof Error && !(error instanceof TypeError)
        ? error.message : "Não foi possível consultar a comanda. Tente novamente.");
    } finally {
      checkingTab.current = false;
      setValidatingTab(false);
    }
  }

  function selectTab(number: string) {
    const normalized = number.trim();

    if (!isTabNumber(normalized)) {
      setError("Digite um número de comanda válido.");
      return;
    }

    return checkTab(normalized, () => {
      updateDraft((current) => current.tabs.some((tab) => tab.number === normalized)
        ? current
        : { ...current, tabs: [...current.tabs, { number: normalized, items: [] }] });
      setCurrentTab(normalized);
      setTabInput("");
      setStep("catalog");
    });
  }

  function finishCurrentTab() {
    setCurrentTab(null);
    setTabInput("");
    setStep("tab");
  }

  function openProduct(product: Product) {
    if (!currentTab) return;

    setSelectedProduct(product);
    setConfiguration(emptyConfiguration(product));
    setError("");
    setStep("customize");
  }

  function toggleOption(groupId: string, optionId: string, max: number) {
    setConfiguration((current) => {
      const selected = current.selectedOptions[groupId] ?? [];
      const alreadySelected = selected.includes(optionId);

      let next: string[];

      if (max === 1) {
        next = [optionId];
      } else if (alreadySelected) {
        next = selected.filter((id) => id !== optionId);
      } else if (selected.length < max) {
        next = [...selected, optionId];
      } else {
        next = selected;
      }

      return {
        ...current,
        selectedOptions: {
          ...current.selectedOptions,
          [groupId]: next,
        },
      };
    });
  }

  function toggleIngredient(ingredient: string) {
    setConfiguration((current) => {
      const exists = current.removedIngredients.includes(ingredient);

      return {
        ...current,
        removedIngredients: exists
          ? current.removedIngredients.filter(
              (item) => item !== ingredient,
            )
          : [...current.removedIngredients, ingredient],
      };
    });
  }

  function getChosenModifiers(): DraftModifier[] {
    if (!selectedProduct) return [];

    return selectedProduct.modifierGroups.flatMap((group) => {
      const selectedIds =
        configuration.selectedOptions[group.id] ?? [];

      return group.options
        .filter((option) => selectedIds.includes(option.id))
        .map((option) => ({
          groupId: group.id,
          groupName: group.name,
          optionId: option.id,
          optionName: option.name,
          priceDelta: option.priceDelta,
        }));
    });
  }

  function getUnitPriceInCents() {
    if (!selectedProduct) return 0;

    const modifiers = getChosenModifiers();

    return (
      selectedProduct.priceInCents +
      (selectedProduct.variants.find(({ id }) => id === configuration.variantId)?.priceDeltaInCents ?? 0) +
      selectedProduct.ingredients.reduce((total, entry) =>
        total + (entry.addonInCents ?? 0) * (configuration.addons[entry.ingredientId] ?? 0), 0) +
      modifiers.reduce(
        (total, modifier) => total + modifier.priceDelta,
        0,
      )
    );
  }

  function validateConfiguration() {
    if (!selectedProduct) return false;

    for (const group of selectedProduct.modifierGroups) {
      const selected =
        configuration.selectedOptions[group.id] ?? [];

      if (
        selected.length < group.minSelections ||
        (group.required && selected.length === 0)
      ) {
        setError(`Selecione uma opção em "${group.name}".`);
        return false;
      }
    }

    if (configuration.quantity < 1) {
      setError("A quantidade precisa ser maior que zero.");
      return false;
    }

    setError("");
    return true;
  }

  function continueWithoutSplit() {
    if (!validateConfiguration() || !currentTab) return;

    saveConfiguredItem([currentTab]);
  }

  function startSplit() {
    if (!validateConfiguration() || !currentTab) return;

    setParticipants([currentTab]);
    setParticipantInput("");
    setError("");
    setStep("split");
  }

  function addParticipant() {
    const number = participantInput.trim();

    if (!isTabNumber(number)) {
      setError("Digite um número de comanda válido.");
      return;
    }

    if (participants.includes(number)) {
      setError("Essa comanda já foi adicionada.");
      return;
    }

    return checkTab(number, () => {
      setParticipants((current) => [...current, number]);
      setParticipantInput("");
    });
  }

  function removeParticipant(number: string) {
    if (number === currentTab) return;

    setParticipants((current) =>
      current.filter((participant) => participant !== number),
    );
  }

  function saveConfiguredItem(participantNumbers: string[]) {
    if (!selectedProduct || !currentTab) return;

    const unitPriceInCents = getUnitPriceInCents();
    const totalInCents =
      unitPriceInCents * configuration.quantity;

    const itemParticipants = splitTotal(totalInCents, participantNumbers);
    const ingredients = selectedProduct.ingredients.flatMap((entry): DraftIngredient[] => {
      const { ingredientId, name } = entry;
      const changes: DraftIngredient[] = [];
      if (configuration.removedIngredients.includes(ingredientId)) {
        changes.push({ ingredientId, name, action: "REMOVE" });
      }
      const quantity = configuration.addons[ingredientId];
      if (quantity) changes.push({ ingredientId, name, action: "ADD", quantity });
      return changes;
    });

    const item: DraftItem = {
      id: crypto.randomUUID(),
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      requestedBy: currentTab,
      participants: itemParticipants,
      quantity: configuration.quantity,
      unitPriceInCents,
      modifiers: getChosenModifiers(),
      removedIngredients: ingredients.filter(({ action }) => action === "REMOVE").map(({ name }) => name),
      ingredients,
      variantId: configuration.variantId,
      variantName: selectedProduct.variants.find(({ id }) => id === configuration.variantId)?.name,
      containerId: configuration.containerId,
      containerName: selectedProduct.containers.find(({ id }) => id === configuration.containerId)?.name,
      notes: configuration.notes.trim(),
      status: "DRAFT",
    };

    updateDraft((current) => {
      const nextTabs = [...current.tabs];

      // O item fica armazenado na comanda que solicitou o produto.
      const requesterIndex = nextTabs.findIndex(
        (tab) => tab.number === currentTab,
      );

      if (requesterIndex === -1) return current;

      nextTabs[requesterIndex] = {
        ...nextTabs[requesterIndex],
        items: appendItem(nextTabs[requesterIndex].items, item),
      };

      // Participantes também passam a existir no atendimento,
      // mesmo que ainda não tenham solicitado produtos.
      for (const number of participantNumbers) {
        const exists = nextTabs.some(
          (tab) => tab.number === number,
        );

        if (!exists) {
          nextTabs.push({
            number,
            items: [],
          });
        }
      }

      return {
        ...current,
        tabs: nextTabs,
      };
    });

    setSelectedProduct(null);
    setConfiguration(emptyConfiguration());
    setError("");
    setStep("catalog");
  }

  async function continueToTableSelection() {
    if (loadingTables) return;
    if (!draft || activeItems.length === 0) {
      setError("Adicione pelo menos um produto ao atendimento.");
      return;
    }

    setError("");
    setLoadingTables(true);
    try {
      const availableTables = await getTables();
      setTables(availableTables);
      const numbers = new Set(draft.tabs.map(({ number }) => number));
      const linkedTables = availableTables.filter(({ tabNumbers }) =>
        tabNumbers.some((number) => numbers.has(number)),
      );
      if (linkedTables.length > 1) {
        setError("As comandas deste pedido estão em mesas diferentes.");
        return;
      }
      const table = linkedTables[0] ?? availableTables.find(({ id }) => id === draft.selectedTableId);
      if (table) setSelectedTable(table);
      setStep("table");
    } catch {
      setError("Não foi possível carregar as mesas. Tente novamente.");
    } finally {
      setLoadingTables(false);
    }
  }

  function selectTable(table: RestaurantTable) {
    const otherTable = tables.find(({ id, tabNumbers }) =>
      id !== table.id && tabNumbers.some((number) => draft?.tabs.some((tab) => tab.number === number)),
    );
    if (otherTable) {
      setError(`Uma das comandas já está na mesa ${otherTable.name}.`);
      return;
    }

    setSelectedTable(table);
    setError("");
    setStep("review");
  }

  async function confirmOrder() {
    if (!draft || !selectedTable || pendingConfirmation.current || draft.status !== "DRAFT") return;
    pendingConfirmation.current = true;
    setConfirming(true);
    setError("");

    try {
      await confirmDraft(draft, selectedTable.id, saveDraft);
      setStep("done");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível confirmar o atendimento.");
    } finally {
      pendingConfirmation.current = false;
      setConfirming(false);
    }
  }

  function goBack() {
    if (pendingConfirmation.current || checkingTab.current) return;
    setError("");

    if (step === "customize") {
      setSelectedProduct(null);
      setStep("catalog");
      return;
    }

    if (step === "split") {
      setStep("customize");
      return;
    }

    if (step === "table") {
      setStep("tab");
      return;
    }

    if (step === "review") {
      setStep("table");
      return;
    }

    if (step === "catalog") {
      finishCurrentTab();
    }
  }


  if (!draft) {
    return (
      <main className="order-page">
        <h1>Atendimento não encontrado</h1>
        <p>O rascunho pode ter expirado ou não existir nesta sessão.</p>
        <button onClick={() => router.push("/pedidos")}>
          Iniciar novo atendimento
        </button>
      </main>
    );
  }

  if (draft.status === "CONFIRMED" && step !== "done") {
    return (
      <main className="order-page">
        <h1>Atendimento já confirmado</h1>
        <button onClick={() => router.push("/pedidos")}>
          Voltar
        </button>
      </main>
    );
  }

  return (
    <main className="order-page">
      <header className="order-header">
        <div>
          <span className="order-eyebrow">ATENDIMENTO</span>
          <h1>Novo pedido</h1>
        </div>

        <span className="order-draft-label">
          Rascunho #{draft.id.slice(0, 8)}
        </span>
      </header>

      {error && <div className="order-error" role="alert">{error}</div>}
      {catalogError && (
        <div className="order-error" role="alert">
          {catalogError} <button type="button" onClick={() => {
            setCatalogError("");
            setCatalogAttempt((attempt) => attempt + 1);
          }}>Tentar novamente</button>
        </div>
      )}

      {/* ETAPA 1 — SELEÇÃO DA COMANDA */}
      {step === "tab" && (
        <section className="order-panel">
          <button className="order-back" onClick={() => router.push("/operacao/garcom")}>
            ← Voltar
          </button>

          <h2>Qual comanda deseja lançar?</h2>
          <p>
            Cada comanda pode receber seus próprios produtos.
            Você poderá adicionar outras antes de escolher a mesa.
          </p>

          <form
            className="tab-input-form"
            onSubmit={(event) => {
              event.preventDefault();
              selectTab(tabInput);
            }}
          >
            <label htmlFor="tab-number">Número da comanda</label>

            <input
              id="tab-number"
              ref={tabField}
              autoFocus
              inputMode="numeric"
              value={tabInput}
              onChange={(event) =>
                setTabInput(tabDigits(event.target.value))
              }
              placeholder="Ex.: 101"
            />

            <div className="tab-keypad" role="group" aria-label="Teclado numérico">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "Limpar", "0", "Apagar"].map((key) => (
                <button key={key} type="button" onClick={() => {
                  setTabInput((value) => key === "Limpar" ? "" : key === "Apagar" ? value.slice(0, -1) : tabDigits(value + key));
                  tabField.current?.focus();
                }}>{key}</button>
              ))}
            </div>
            <button type="submit" disabled={validatingTab || !tabInput.trim()}>
              Selecionar comanda
            </button>
          </form>

          <section className="order-open-tabs" aria-label="Escolha rápida de comandas abertas">
            <h3>Comandas abertas</h3>
            <p>Escolha uma comanda para lançar o pedido.</p>
            {openTabsError && <p role="alert">{openTabsError} <button type="button" onClick={() => setOpenTabsAttempt((value) => value + 1)}>Tentar novamente</button></p>}
            {!openTabs && !openTabsError && <p role="status">Carregando comandas…</p>}
            {openTabs?.length === 0 && <p>Nenhuma comanda aberta na portaria.</p>}
            <div className="tab-list">{openTabs?.filter((tab) => !draft.tabs.some((entry) => entry.number === tab.number)).map((tab) => <button key={tab.number} type="button" disabled={validatingTab} onClick={() => void selectTab(tab.number)}>
              <strong>Comanda {tab.number}</strong>{tab.customerName && <span>{tab.customerName}</span>}
            </button>)}</div>
          </section>

          {draft.tabs.length > 0 && (
            <div className="existing-tabs">
              <h3>Comandas deste atendimento</h3>

              <div className="tab-list">
                {draft.tabs.map((tab) => (
                  <button
                    key={tab.number}
                    disabled={validatingTab}
                    onClick={() => selectTab(tab.number)}
                  >
                    <strong>Comanda {tab.number}</strong>
                    <span>
                      {tab.items.length} produto(s)
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeItems.length > 0 && (
            <button
              className="order-primary"
              onClick={continueToTableSelection} disabled={loadingTables}
            >
              Finalizar atendimento
            </button>
          )}
        </section>
      )}

      {/* ETAPA 2 — CATÁLOGO */}
      {step === "catalog" && currentTab && (
        <section>
          <div className="step-heading">
            <div>
              <span className="order-eyebrow">LANÇAMENTO</span>
              <h2>Comanda {currentTab}</h2>
            </div>

            <button
              className="order-secondary"
              onClick={finishCurrentTab}
              disabled={loadingTables}
            >
              Adicionar outra comanda
            </button>
          </div>

          <div className="catalog-layout">
            <div className="catalog-main">
              <input
                className="catalog-search"
                placeholder="Buscar produto..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <nav className="category-list">
                {categories.map((item) => (
                  <button
                    key={item}
                    className={category === item ? "active" : ""}
                    onClick={() => setCategory(item)}
                  >
                    {item}
                  </button>
                ))}
              </nav>

              <div className="product-grid">
                {filteredProducts.map((product) => (
                  <button
                    key={product.id}
                    className="product-card"
                    onClick={() => openProduct(product)}
                  >
                    <Image src={product.image || "/product-placeholder.svg"} alt="" width={360} height={135} unoptimized />
                    <div>
                      <strong>{product.name}</strong>
                      <span>{money(product.priceInCents)}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <aside className="order-summary">
              <h3>Comanda {currentTab}</h3>

              {currentTabData?.items.length ? (
                currentTabData.items.map((item) => (
                  <div className="summary-item" key={item.id}>
                    <div>
                      <strong>
                        {item.quantity}x {item.productName}
                      </strong>
                      <span>
                        {item.participants.length > 1
                          ? `Dividido entre ${item.participants.length} comandas`
                          : "Sem divisão"}
                      </span>
                    </div>

                    <strong>
                      {money(
                        item.unitPriceInCents * item.quantity,
                      )}
                    </strong>
                  </div>
                ))
              ) : (
                <p className="empty-state">
                  Nenhum produto nesta comanda.
                </p>
              )}

              <button
                className="order-primary"
                onClick={continueToTableSelection}
                disabled={loadingTables || activeItems.length === 0}
              >
                {loadingTables ? "Carregando mesas…" : "Finalizar atendimento"}
              </button>
            </aside>
          </div>
        </section>
      )}

      {/* ETAPA 3 — PERSONALIZAÇÃO */}
      {step === "customize" && selectedProduct && (
        <section className="order-panel">
          <button className="order-back" onClick={goBack}>
            ← Voltar ao catálogo
          </button>

          <div className="customize-layout">
            <Image
              className="customize-image"
              src={selectedProduct.image || "/product-placeholder.svg"}
              alt={selectedProduct.name}
              width={480}
              height={360}
              unoptimized
            />

            <div className="customize-content">
              <span className="order-eyebrow">
                PERSONALIZAÇÃO · COMANDA {currentTab}
              </span>

              <h2>{selectedProduct.name}</h2>
              <p>{selectedProduct.description}</p>

              {selectedProduct.variants.length > 0 && (
                <fieldset className="modifier-group"><legend>Variação</legend>
                  <label className="option-row"><input type="radio" name="product-variant" checked={!configuration.variantId} onChange={() => setConfiguration((current) => ({ ...current, variantId: undefined }))} /><span>Padrão</span></label>
                  {selectedProduct.variants.map((variant) => <label className="option-row" key={variant.id}>
                    <input type="radio" name="product-variant" checked={configuration.variantId === variant.id} onChange={() => setConfiguration((current) => ({ ...current, variantId: variant.id }))} />
                    <span>{variant.name}</span>{variant.priceDeltaInCents !== 0 && <strong>{variant.priceDeltaInCents > 0 ? "+" : ""}{money(variant.priceDeltaInCents)}</strong>}
                  </label>)}
                </fieldset>
              )}
              {selectedProduct.containers.length > 0 && (
                <fieldset className="modifier-group"><legend>Recipiente</legend>
                  <label className="option-row"><input type="radio" name="product-container" checked={!configuration.containerId} onChange={() => setConfiguration((current) => ({ ...current, containerId: undefined }))} /><span>Padrão</span></label>
                  {selectedProduct.containers.map((container) => <label className="option-row" key={container.id}>
                    <input type="radio" name="product-container" checked={configuration.containerId === container.id} onChange={() => setConfiguration((current) => ({ ...current, containerId: container.id }))} /><span>{container.name}</span>
                  </label>)}
                </fieldset>
              )}

              {selectedProduct.modifierGroups.map((group) => (
                <fieldset className="modifier-group" key={group.id}>
                  <legend>{group.name}</legend>

                  <span className="field-hint">
                    {group.required ? "Obrigatório" : "Opcional"}
                    {group.maxSelections > 1
                      ? ` · Até ${group.maxSelections} opções`
                      : ""}
                  </span>

                  {!group.required && group.minSelections === 0 && group.maxSelections === 1 && <label className="option-row">
                    <input type="radio" name={group.id} checked={(configuration.selectedOptions[group.id] ?? []).length === 0} onChange={() => setConfiguration((current) => ({ ...current, selectedOptions: { ...current.selectedOptions, [group.id]: [] } }))} /><span>Sem opção</span>
                  </label>}
                  {group.options.map((option) => {
                    const checked = (
                      configuration.selectedOptions[group.id] ?? []
                    ).includes(option.id);

                    return (
                      <label className="option-row" key={option.id}>
                        <input
                          type={
                            group.maxSelections === 1
                              ? "radio"
                              : "checkbox"
                          }
                          name={group.id}
                          checked={checked}
                          onChange={() =>
                            toggleOption(
                              group.id,
                              option.id,
                              group.maxSelections,
                            )
                          }
                        />

                        <span>{option.name}</span>

                        {option.priceDelta > 0 && (
                          <strong>
                            +{money(option.priceDelta)}
                          </strong>
                        )}
                      </label>
                    );
                  })}
                </fieldset>
              ))}

              {selectedProduct.ingredients.some(({ removable }) => removable) && (
                <fieldset className="modifier-group">
                  <legend>Remover ingredientes</legend>

                  {selectedProduct.ingredients.filter(({ removable }) => removable).map(
                    ({ ingredientId, name }) => (
                      <label className="option-row" key={ingredientId}>
                        <input
                          type="checkbox"
                          checked={configuration.removedIngredients.includes(
                            ingredientId,
                          )}
                          onChange={() =>
                            toggleIngredient(ingredientId)
                          }
                        />
                        <span>Sem {name}</span>
                      </label>
                    ),
                  )}
                </fieldset>
              )}

              {selectedProduct.ingredients.some(({ addonInCents }) => addonInCents !== null) && (
                <fieldset className="modifier-group">
                  <legend>Adicionais por unidade</legend>
                  {selectedProduct.ingredients.filter(({ addonInCents }) => addonInCents !== null).map((entry) => (
                    <div className="option-row addon-row" key={entry.ingredientId}>
                      <span>{entry.name} (+{money(entry.addonInCents ?? 0)})</span>
                      <div className="addon-stepper" role="group" aria-label={"Quantidade adicional de " + entry.name}>
                        <button type="button" aria-label={"Diminuir adicional de " + entry.name} disabled={(configuration.addons[entry.ingredientId] ?? 0) === 0} onClick={() => setConfiguration((current) => ({ ...current, addons: { ...current.addons, [entry.ingredientId]: addonQuantity(current.addons[entry.ingredientId] ?? 0, -1) } }))}>−</button>
                        <output aria-live="polite" aria-label={"Porções adicionais de " + entry.name}>{configuration.addons[entry.ingredientId] ?? 0}</output>
                        <button type="button" aria-label={"Aumentar adicional de " + entry.name} disabled={(configuration.addons[entry.ingredientId] ?? 0) >= 999} onClick={() => setConfiguration((current) => ({ ...current, addons: { ...current.addons, [entry.ingredientId]: addonQuantity(current.addons[entry.ingredientId] ?? 0, 1) } }))}>+</button>
                      </div>
                    </div>
                  ))}
                </fieldset>
              )}

              <label className="field-label">
                Observações
                <textarea
                  value={configuration.notes}
                  maxLength={500}
                  onChange={(event) =>
                    setConfiguration((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                  placeholder="Alguma observação sobre o produto?"
                />
              </label>

              <div className="quantity-control">
                <span>Quantidade</span>

                <div>
                  <button
                    onClick={() =>
                      setConfiguration((current) => ({
                        ...current,
                        quantity: Math.max(1, current.quantity - 1),
                      }))
                    }
                  >
                    −
                  </button>

                  <strong>{configuration.quantity}</strong>

                  <button
                    onClick={() =>
                      setConfiguration((current) => ({
                        ...current,
                        quantity: Math.min(9999, current.quantity + 1),
                      }))
                    }
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="customize-total">
                <span>Total do produto</span>
                <strong>
                  {money(
                    getUnitPriceInCents() * configuration.quantity,
                  )}
                </strong>
              </div>

              <div className="customize-actions">
                <button
                  className="order-secondary"
                  onClick={continueWithoutSplit}
                >
                  Adicionar sem dividir
                </button>

                <button
                  className="order-primary"
                  onClick={startSplit}
                >
                  Continuar para divisão
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ETAPA 4 — DIVISÃO */}
      {step === "split" && selectedProduct && (
        <section className="order-panel split-panel">
          <button className="order-back" onClick={goBack}>
            ← Voltar à personalização
          </button>

          <span className="order-eyebrow">DIVISÃO DO PRODUTO</span>
          <h2>{selectedProduct.name}</h2>

          <p>
            Informe as comandas que vão participar do pagamento.
            A comanda {currentTab} é a solicitante.
          </p>

          <div className="split-total">
            <span>Valor total</span>
            <strong>
              {money(
                getUnitPriceInCents() * configuration.quantity,
              )}
            </strong>
          </div>

          <form
            className="tab-input-form"
            onSubmit={(event) => {
              event.preventDefault();
              addParticipant();
            }}
          >
            <label htmlFor="participant-number">
              Adicionar comanda participante
            </label>

            <div className="split-input-row">
              <input
                id="participant-number"
                autoFocus
                inputMode="numeric"
                value={participantInput}
                onChange={(event) =>
                  setParticipantInput(
                    event.target.value.replace(/\D/g, "").slice(0, 6),
                  )
                }
                placeholder="Digite o número"
              />

              <button type="submit" disabled={validatingTab || !participantInput.trim()}>
                Adicionar
              </button>
            </div>
          </form>

          <div className="participant-list">
            {participants.map((number) => (
              <div className="participant-row" key={number}>
                <div>
                  <strong>Comanda {number}</strong>
                  {number === currentTab && (
                    <span>Solicitante</span>
                  )}
                </div>

                {number !== currentTab && (
                  <button onClick={() => removeParticipant(number)}>
                    Remover
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="split-preview">
            <span>Divisão igualitária estimada</span>
            <strong>
              {money(
                Math.floor(
                  (getUnitPriceInCents() * configuration.quantity) /
                    Math.max(1, participants.length),
                ),
              )}
              {" "}
              por comanda
            </strong>
            <small>
              Eventuais centavos restantes serão distribuídos na
              confirmação da divisão.
            </small>
          </div>

          <button
            className="order-primary"
            disabled={validatingTab || participants.length < 2}
            onClick={() => saveConfiguredItem(participants)}
          >
            Confirmar divisão e adicionar produto
          </button>
        </section>
      )}

      {/* ETAPA 5 — SELEÇÃO DA MESA */}
      {step === "table" && (
        <section className="order-panel">
          <button className="order-back" onClick={goBack}>
            ← Voltar às comandas
          </button>

          <span className="order-eyebrow">FINALIZAÇÃO</span>
          <h2>Selecione a mesa</h2>
          <p>
            A mesa será vinculada ao atendimento somente após a
            confirmação.
          </p>

          <div className="table-grid">
            {tables.map((table) => (
              <button
                key={table.id}
                className={
                  table.status === "FREE"
                    ? "table-card"
                    : "table-card occupied"
                }
                disabled={table.status === "CLEANING"}
                onClick={() => selectTable(table)}
                aria-pressed={selectedTable?.id === table.id}
              >
                <strong>Mesa {table.name}</strong>
                <span>{table.sector}</span>
                <small>
                  {table.status === "FREE" ? "Livre" : table.status === "CLEANING" ? "Aguardando limpeza" : "Em atendimento"}
                  {table.tabNumbers.length > 0 && ` · Comandas ${table.tabNumbers.join(", ")}`}
                </small>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ETAPA 6 — REVISÃO */}
      {step === "review" && selectedTable && (
        <section className="order-panel">
          <button className="order-back" onClick={goBack}>
            ← Voltar às mesas
          </button>

          <span className="order-eyebrow">REVISÃO FINAL</span>
          <h2>Mesa {selectedTable.name}</h2>
          <p>{selectedTable.sector}</p>

          {draft.tabs.map((tab) => {
            if (tab.items.length === 0) return null;

            return (
              <div className="review-tab" key={tab.number}>
                <h3>Comanda {tab.number}</h3>

                {tab.items.map((item) => (
                  <div className="review-item" key={item.id}>
                    <div>
                      <strong>
                        {item.quantity}x {item.productName}
                      </strong>

                      <span>
                        Solicitado pela comanda {item.requestedBy}
                      </span>

                      {item.modifiers.map((modifier) => (
                        <small key={modifier.optionId}>
                          {modifier.groupName}: {modifier.optionName}
                        </small>
                      ))}

                      {item.removedIngredients.length > 0 && (
                        <small>
                          Sem: {item.removedIngredients.join(", ")}
                        </small>
                      )}

                      {item.participants.length > 1 && (
                        <small>
                          Dividido entre:{" "}
                          {item.participants
                            .map((participant) => participant.tabNumber)
                            .join(", ")}
                        </small>
                      )}

                      {item.variantName && <small>Variação: {item.variantName}</small>}
                      {item.containerName && <small>Recipiente: {item.containerName}</small>}
                      {item.ingredients?.filter(({ action }) => action === "ADD").map((entry) => (
                        <small key={entry.ingredientId}>+ {entry.quantity}x {entry.name} por unidade</small>
                      ))}
                      {item.notes && <small>{item.notes}</small>}
                    </div>

                    <strong>
                      {money(
                        item.unitPriceInCents * item.quantity,
                      )}
                    </strong>
                  </div>
                ))}
              </div>
            );
          })}

          <div className="review-total">
            <span>Total do atendimento</span>
            <strong>{money(draftTotal)}</strong>
          </div>

          <button className="order-primary" onClick={confirmOrder} disabled={confirming}>
            {confirming ? "Confirmando…" : "Confirmar atendimento"}
          </button>
        </section>
      )}

      {/* ETAPA 7 — CONCLUÍDO */}
      {step === "done" && (
        <section className="order-panel order-done">
          <div className="success-icon">✓</div>
          <span className="order-eyebrow">ATENDIMENTO CONFIRMADO</span>
          <h2>Mesa {selectedTable?.name}</h2>

          <p>
            O atendimento e o pedido foram registrados.
          </p>

          <div className="review-total">
            <span>Total</span>
            <strong>{money(draftTotal)}</strong>
          </div>

          <button
            className="order-primary"
            onClick={() => router.push("/pedidos")}
          >
            Novo atendimento
          </button>
        </section>
      )}
    </main>
  );
}
