"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { identityRequest, type Employee } from "./identity-api";
import { landingPath } from "./operation-areas";

export function OperationsLink() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let active = true;
    identityRequest<Employee>("me").then(({ roles }) => {
      if (active) setVisible(landingPath(roles) === "/operacao");
    }).catch(() => {
      if (active) setVisible(false);
    });
    return () => { active = false; };
  }, []);

  return visible ? <Link href="/operacao">← Operação</Link> : null;
}
