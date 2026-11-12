import type {
  CreateServiceSessionDto,
} from "./create-service-session.dto";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export type CreateServiceSessionResponse = {
  id: string;
  status: "OPEN";
  tableId: string;

  tabs: {
    id: string;
    number: string;
  }[];

  createdAt: string;
};

export async function createServiceSession(
  dto: CreateServiceSessionDto,
): Promise<CreateServiceSessionResponse> {
  const response = await fetch(`${API_URL}/service-sessions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(dto),
  });

  if (!response.ok) {
    throw new Error("Não foi possível criar o atendimento.");
  }

  return response.json();
}