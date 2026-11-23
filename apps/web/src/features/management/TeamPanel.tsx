"use client";
import { useEffect, useId, useState } from "react";
import { Users, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { identityRequest, roleNames, type Employee } from "@/features/identity/identity-api";
export function TeamPanel({ employees, onCreated }: { employees: Employee[]; onCreated: (employee: Employee) => void }) {
  const inputId = useId();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <>{error && <p role="alert">{error}</p>}
          <section id="funcionarios" className="dashboard-team">
            <div className="dashboard-section-heading"><div><p className="dashboard-eyebrow">Pessoas e permissões</p><h2>Sua equipe</h2></div><Users /></div>
            <div className="dashboard-team-layout"><div className="dashboard-roster"><div className="dashboard-roster-head"><span>Funcionário</span><span>Acesso</span></div><ul>{employees.map((entry) => (
              <li key={entry.id}><div>{entry.name}<small>@{entry.username}</small></div><span>{entry.roles.map((role) => roleNames[role]).join(", ")}</span></li>
            ))}</ul></div>
            <form id="cadastro-funcionario" className="dashboard-form" onSubmit={async (event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = new FormData(form);
              setBusy(true);
              setError("");
              try {
                const created = await identityRequest<Employee>("employees", "POST", {
                  name: data.get("name"), username: data.get("username"),
                  password: data.get("password"), roles: data.getAll("roles"),
                });
                onCreated(created);
                form.reset();
              } catch (cause) {
                setError(cause instanceof Error ? cause.message : "Falha no cadastro.");
              } finally {
                setBusy(false);
              }
            }}>
              <Label htmlFor={inputId + "-name"}>Nome</Label>
              <Input id={inputId + "-name"} name="name" minLength={2} maxLength={100} required />
              <Label htmlFor={inputId + "-username"}>Usuário</Label>
              <Input id={inputId + "-username"} name="username" required />
              <Label htmlFor={inputId + "-password"}>Senha inicial</Label>
              <Input id={inputId + "-password"} name="password" type="password" autoComplete="new-password" required />
              <fieldset>
                <legend>Funções</legend>
                {Object.entries(roleNames).map(([role, name]) => (
                  <label key={role} className="option-row"><input type="checkbox" name="roles" value={role} />{name}</label>
                ))}
              </fieldset>
              <Button type="submit" disabled={busy}>{busy ? "Cadastrando…" : "Cadastrar funcionário"}<Plus /></Button>
            </form></div>
          </section>
  </>;
}
export function ManageTeamPanel() {
  const [employees, setEmployees] = useState<Employee[]>([]), [error, setError] = useState("");
  useEffect(() => { let active = true; identityRequest<Employee[]>("employees").then((rows) => { if (active) setEmployees(rows); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Falha ao carregar equipe."); }); return () => { active = false; }; }, []);
  return <>{error && <p role="alert">{error}</p>}<TeamPanel employees={employees} onCreated={(employee) => setEmployees((current) => [...current, employee])} /></>;
}
