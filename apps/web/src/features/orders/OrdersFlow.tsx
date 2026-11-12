
"use client";

import {
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

import { useRouter } from "next/navigation";
import {
  getDraftSnapshot,
  saveDraft,
  subscribeDraft,
} from "./draft-storage";
import { products, tables } from "./mocks";

import type {
  DraftItem,
  DraftModifier,
  DraftParticipant,
  OrderDraft,
  Product,
  RestaurantTable,
} from "./types";
import Image from "next/image";

import { createServiceSession } from "./service-sessions.api";
import { toCreateServiceSessionDto } from "./create-service-session.mapper";

type Step =
  | "tab"
  | "catalog"
  | "customize"
  | "split"
  | "table"
  | "review"
  | "done";

type ProductConfiguration = {
  quantity: number;
  selectedOptions: Record<string, string[]>;
  removedIngredients: string[];
  notes: string;
};

const money = (cents: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);

const toCents = (value: number) => Math.round(value * 100);

function emptyConfiguration(): ProductConfiguration {
  return {
    quantity: 1,
    selectedOptions: {},
    removedIngredients: [],
    notes: "",
  };
}

export default function OrdersFlow({ draftId }: { draftId: string }) {
  const router = useRouter();

  const [step, setStep] = useState<Step>("tab");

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

  const draft = useSyncExternalStore(
    (callback) => subscribeDraft(draftId, callback),
    () => getDraftSnapshot(draftId),
    () => null,
  );

  const categories = useMemo(
    () => ["Todos", ...new Set(products.map((product) => product.category))],
    [],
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
  }, [category, search]);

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

  function startTab(number: string) {
    const normalized = number.trim();

    if (!/^\d{1,6}$/.test(normalized)) {
      setError("Digite um número de comanda válido.");
      return;
    }

    updateDraft((current) => {
      const exists = current.tabs.some(
        (tab) => tab.number === normalized,
      );

      if (exists) return current;

      return {
        ...current,
        tabs: [
          ...current.tabs,
          {
            number: normalized,
            items: [],
          },
        ],
      };
    });

    setCurrentTab(normalized);
    setTabInput("");
    setError("");
    setStep("catalog");
  }

  function selectExistingTab(number: string) {
    setCurrentTab(number);
    setError("");
    setStep("catalog");
  }

  function finishCurrentTab() {
    setCurrentTab(null);
    setTabInput("");
    setStep("tab");
  }

  function openProduct(product: Product) {
    if (!currentTab) return;

    setSelectedProduct(product);
    setConfiguration(emptyConfiguration());
    setError("");
    setStep("customize");
  }

  function toggleOption(groupId: string, optionId: string, max: number) {
    setConfiguration((current) => {
      const selected = current.selectedOptions[groupId] ?? [];
      const alreadySelected = selected.includes(optionId);

      let next: string[];

      if (alreadySelected) {
        next = selected.filter((id) => id !== optionId);
      } else if (max === 1) {
        next = [optionId];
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
          priceDelta: toCents(option.priceDelta),
        }));
    });
  }

  function getUnitPriceInCents() {
    if (!selectedProduct) return 0;

    const modifiers = getChosenModifiers();

    return (
      toCents(selectedProduct.price) +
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

    if (!/^\d{1,6}$/.test(number)) {
      setError("Digite um número de comanda válido.");
      return;
    }

    if (participants.includes(number)) {
      setError("Essa comanda já foi adicionada.");
      return;
    }

    setParticipants((current) => [...current, number]);
    setParticipantInput("");
    setError("");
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

    // Distribui os centavos restantes sem perder valores.
    const baseAmount = Math.floor(
      totalInCents / participantNumbers.length,
    );

    const remainder = totalInCents % participantNumbers.length;

    const itemParticipants: DraftParticipant[] =
      participantNumbers.map((number, index) => ({
        tabNumber: number,
        amountInCents: baseAmount + (index < remainder ? 1 : 0),
      }));

    const item: DraftItem = {
      id: crypto.randomUUID(),
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      requestedBy: currentTab,
      participants: itemParticipants,
      quantity: configuration.quantity,
      unitPriceInCents,
      modifiers: getChosenModifiers(),
      removedIngredients: configuration.removedIngredients,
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
        items: [...nextTabs[requesterIndex].items, item],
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

  function continueToTableSelection() {
    if (!draft || activeItems.length === 0) {
      setError("Adicione pelo menos um produto ao atendimento.");
      return;
    }

    setError("");
    setStep("table");
  }

  function selectTable(table: RestaurantTable) {
    if (table.status !== "FREE") return;

    setSelectedTable(table);
    setError("");
    setStep("review");
  }

  async function confirmOrder() {
    if (!draft || !selectedTable) return;

    const draftToConfirm: OrderDraft = {
      ...draft,
      selectedTableId: selectedTable.id,
    };

    try {
      const dto = toCreateServiceSessionDto(draftToConfirm);

      const session = await createServiceSession(dto);

      updateDraft((current) => ({
        ...current,
        status: "CONFIRMED",
        selectedTableId: selectedTable.id,
        serverId: session.id,
        tabs: current.tabs.map((tab) => ({
          ...tab,
          items: tab.items.map((item) => ({
            ...item,
            status:
              item.status === "DRAFT" ? "CONFIRMED" : item.status,
          })),
        })),
      }));

      setStep("done");
    } catch (error) {
      console.error("Erro ao confirmar atendimento:", error);
    }
  }

  function goBack() {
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

      {error && <div className="order-error">{error}</div>}

      {/* ETAPA 1 — SELEÇÃO DA COMANDA */}
      {step === "tab" && (
        <section className="order-panel">
          <button className="order-back" onClick={() => router.push("/pedidos")}>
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
              startTab(tabInput);
            }}
          >
            <label htmlFor="tab-number">Número da comanda</label>

            <input
              id="tab-number"
              autoFocus
              inputMode="numeric"
              value={tabInput}
              onChange={(event) =>
                setTabInput(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="Ex.: 101"
            />

            <button type="submit" disabled={!tabInput.trim()}>
              Abrir comanda
            </button>
          </form>

          {draft.tabs.length > 0 && (
            <div className="existing-tabs">
              <h3>Comandas deste atendimento</h3>

              <div className="tab-list">
                {draft.tabs.map((tab) => (
                  <button
                    key={tab.number}
                    onClick={() => selectExistingTab(tab.number)}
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
              onClick={continueToTableSelection}
            >
              Finalizar comandas e escolher mesa
            </button>
          )}
        </section>
      )}

      {/* ETAPA 2 — CATÁLOGO */}
      {step === "catalog" && currentTab && (
        <section>
          <div className="step-heading">
            <button className="order-back" onClick={goBack}>
              ← Comandas
            </button>

            <div>
              <span className="order-eyebrow">LANÇAMENTO</span>
              <h2>Comanda {currentTab}</h2>
            </div>

            <button
              className="order-secondary"
              onClick={finishCurrentTab}
            >
              Finalizar comanda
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
                    <img src={product.image} alt="" />
                    <div>
                      <strong>{product.name}</strong>
                      <span>{money(toCents(product.price))}</span>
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
                onClick={finishCurrentTab}
              >
                Concluir esta comanda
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
            <img
              className="customize-image"
              src={selectedProduct.image}
              alt={selectedProduct.name}
            />

            <div className="customize-content">
              <span className="order-eyebrow">
                PERSONALIZAÇÃO · COMANDA {currentTab}
              </span>

              <h2>{selectedProduct.name}</h2>
              <p>{selectedProduct.description}</p>

              {selectedProduct.modifierGroups.map((group) => (
                <fieldset className="modifier-group" key={group.id}>
                  <legend>{group.name}</legend>

                  <span className="field-hint">
                    {group.required ? "Obrigatório" : "Opcional"}
                    {group.maxSelections > 1
                      ? ` · Até ${group.maxSelections} opções`
                      : ""}
                  </span>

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
                            +{money(toCents(option.priceDelta))}
                          </strong>
                        )}
                      </label>
                    );
                  })}
                </fieldset>
              ))}

              {selectedProduct.removableIngredients.length > 0 && (
                <fieldset className="modifier-group">
                  <legend>Remover ingredientes</legend>

                  {selectedProduct.removableIngredients.map(
                    (ingredient) => (
                      <label className="option-row" key={ingredient}>
                        <input
                          type="checkbox"
                          checked={configuration.removedIngredients.includes(
                            ingredient,
                          )}
                          onChange={() =>
                            toggleIngredient(ingredient)
                          }
                        />
                        <span>Sem {ingredient}</span>
                      </label>
                    ),
                  )}
                </fieldset>
              )}

              <label className="field-label">
                Observações
                <textarea
                  value={configuration.notes}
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
                        quantity: current.quantity + 1,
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

              <button type="submit" disabled={!participantInput.trim()}>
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
            disabled={participants.length < 2}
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
                disabled={table.status !== "FREE"}
                className={
                  table.status === "FREE"
                    ? "table-card"
                    : "table-card occupied"
                }
                onClick={() => selectTable(table)}
              >
                <strong>Mesa {table.name}</strong>
                <span>{table.sector}</span>
                <small>
                  {table.status === "FREE" ? "Livre" : "Ocupada"}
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

          <button className="order-primary" onClick={confirmOrder}>
            Confirmar atendimento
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
            O lançamento foi confirmado localmente no protótipo.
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
