import type { OfficerTitle } from "./session";

export type FundingApproval = {
  approvedAt: string;
  approvedBy: string;
  officerTitle: OfficerTitle;
};

export function fundingApprovalComplete(approvals: Pick<FundingApproval, "officerTitle">[]) {
  const roles = new Set(approvals.map(approval => approval.officerTitle));
  return roles.has("Chair") && roles.has("Treasurer") &&
    (roles.has("Vice Chair") || roles.has("Secretary"));
}

export function fundingApprovalSteps(approvals: FundingApproval[]) {
  return (["Chair", "Treasurer", "Vice Chair or Secretary"] as const).map(role => ({
    role,
    approvals: approvals.filter(approval => role === "Vice Chair or Secretary"
      ? approval.officerTitle === "Vice Chair" || approval.officerTitle === "Secretary"
      : approval.officerTitle === role),
  }));
}
