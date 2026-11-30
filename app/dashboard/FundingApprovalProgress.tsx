import { fundingApprovalSteps, type FundingApproval } from "@/lib/funding-approvals";

export default function FundingApprovalProgress({ approvals = [] }: { approvals?: FundingApproval[] }) {
  const steps = fundingApprovalSteps(approvals);
  return <div className="mt-2 space-y-1 text-xs font-normal">
    <p className="font-semibold text-navy">{steps.filter(step => step.approvals.length).length} of 3 approvals recorded</p>
    <ul className="space-y-1">{steps.map(step => <li key={step.role} className="wrap-anywhere">
      <span className={step.approvals.length ? "font-semibold text-emerald-800" : "text-ink-soft"}>{step.role} · {step.approvals.length ? "Approved" : "Pending"}</span>
      {step.approvals.map(approval => <span key={`${approval.officerTitle}-${approval.approvedBy}`} className="block text-ink-soft">{approval.approvedBy} · {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Africa/Kigali" }).format(new Date(approval.approvedAt))}</span>)}
    </li>)}</ul>
  </div>;
}
