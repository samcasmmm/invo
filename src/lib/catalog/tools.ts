/** The tool catalog shown on Home. `href: null` = coming soon. See docs/specs/v2-suite.md. */

export interface Tool {
  name: string;
  description: string;
  href: string | null;
  icon: string; // lucide icon name, resolved in the UI
}

export interface ToolCategory {
  id: string;
  name: string;
  description: string;
  tools: Tool[];
}

export const TOOL_CATEGORIES: ToolCategory[] = [
  {
    id: "billing",
    name: "Invoice & Billing",
    description: "Invoices, quotations, receipts, purchase orders",
    tools: [
      { name: "Invoice", description: "Bill a client, track paid and overdue", href: "/billing?type=invoice", icon: "file-text" },
      { name: "Quotation", description: "Send a quote, convert it to an invoice", href: "/billing?type=quotation", icon: "scroll-text" },
      { name: "Receipt", description: "Confirm a payment you received", href: "/billing?type=receipt", icon: "receipt" },
      { name: "Purchase order", description: "Order goods or services from a vendor", href: "/billing?type=purchase-order", icon: "shopping-cart" },
    ],
  },
  {
    id: "hr",
    name: "HR & Payroll",
    description: "Payslips, salary calculations, HR letters",
    tools: [
      { name: "Payslip", description: "Monthly salary slip with earnings and deductions", href: "/payroll", icon: "wallet" },
      { name: "Salary breakup", description: "Split CTC into basic, HRA, PF and take-home", href: "/payroll/salary-calculator", icon: "calculator" },
      { name: "Offer letter", description: "Job offer with role, pay and joining date", href: null, icon: "mail" },
      { name: "Experience letter", description: "Confirm an employee's tenure and role", href: null, icon: "award" },
    ],
  },
  {
    id: "finance",
    name: "Finance & Tax",
    description: "GST, salary, tax estimates, margins and expenses",
    tools: [
      { name: "GST calculator", description: "Add or remove GST, split CGST/SGST", href: null, icon: "percent" },
      { name: "Income tax estimate", description: "Old vs new regime, at a glance", href: null, icon: "landmark" },
      { name: "Margin calculator", description: "Cost, price, markup and margin", href: null, icon: "trending-up" },
      { name: "Expense tracker", description: "Log and total business expenses", href: null, icon: "piggy-bank" },
    ],
  },
  {
    id: "legal",
    name: "Legal & Templates",
    description: "Agreements, declarations, certificates and letters",
    tools: [
      { name: "Service agreement", description: "Scope, fees and terms with a client", href: null, icon: "file-signature" },
      { name: "NDA", description: "Mutual or one-way confidentiality", href: null, icon: "lock" },
      { name: "Declaration", description: "Self-declaration and undertakings", href: null, icon: "stamp" },
      { name: "Certificate", description: "Completion, appreciation and more", href: null, icon: "badge-check" },
    ],
  },
  {
    id: "ops",
    name: "Business operations",
    description: "Proposals, reports, delivery notes and vendor forms",
    tools: [
      { name: "Proposal", description: "Pitch a project with scope and pricing", href: null, icon: "presentation" },
      { name: "Delivery note", description: "Delivery challan for goods sent", href: null, icon: "truck" },
      { name: "Report", description: "Simple structured business report", href: null, icon: "clipboard-list" },
      { name: "Vendor form", description: "Collect a supplier's details", href: null, icon: "building" },
    ],
  },
  {
    id: "pdf",
    name: "PDF & File utilities",
    description: "PDF tools, converters, QR codes and formatting",
    tools: [
      { name: "Merge PDFs", description: "Combine files into one PDF", href: null, icon: "files" },
      { name: "Split PDF", description: "Extract pages from a PDF", href: null, icon: "scissors" },
      { name: "Images to PDF", description: "Turn photos or scans into a PDF", href: null, icon: "image" },
      { name: "QR code", description: "Payment or link QR codes", href: null, icon: "qr-code" },
    ],
  },
];
