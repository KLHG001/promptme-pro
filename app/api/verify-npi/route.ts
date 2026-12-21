import { NextResponse } from "next/server";
import { isValidNpiFormat } from "@/lib/verification";

export const dynamic = "force-dynamic";

interface NppesResult {
  number?: string;
  basic?: {
    first_name?: string;
    last_name?: string;
    organization_name?: string;
    credential?: string;
    status?: string;
  };
  taxonomies?: Array<{
    desc?: string;
    primary?: boolean;
    state?: string;
    license?: string;
  }>;
  addresses?: Array<{
    state?: string;
    city?: string;
  }>;
}

/**
 * GET /api/verify-npi?npi=1234567893&state=TX
 * Validates CMS Luhn checksum and queries the public CMS NPPES v2.1 API.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawNpi = (searchParams.get("npi") || "").replace(/\D/g, "");
  const expectedState = (searchParams.get("state") || "").trim().toUpperCase();

  if (!isValidNpiFormat(rawNpi)) {
    return NextResponse.json(
      {
        ok: false,
        status: "invalid_format",
        error: "Please enter a valid 10-digit US NPI number (starting with 1 or 2, passing Luhn check).",
      },
      { status: 400 },
    );
  }

  try {
    const res = await fetch(
      `https://npiregistry.cms.hhs.gov/api/?number=${encodeURIComponent(rawNpi)}&version=2.1`,
      {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          status: "error",
          error: `CMS NPPES Registry returned HTTP ${res.status}. Saved for manual admin verification.`,
        },
        { status: 502 },
      );
    }

    const payload = (await res.json()) as { result_count?: number; results?: NppesResult[] };
    const hit = payload.results?.[0];

    if (!payload.result_count || !hit) {
      return NextResponse.json(
        {
          ok: true,
          status: "not_found",
          npi: rawNpi,
          message: "No active record found in CMS NPPES for this NPI number.",
        },
        { status: 200 },
      );
    }

    const basic = hit.basic ?? {};
    const primaryTax =
      hit.taxonomies?.find((t) => t.primary) ?? hit.taxonomies?.[0] ?? {};
    const npiState = (primaryTax.state || hit.addresses?.[0]?.state || "").toUpperCase();
    const providerName = basic.organization_name
      ? basic.organization_name
      : [basic.first_name, basic.last_name, basic.credential].filter(Boolean).join(" ");

    const stateMismatch = Boolean(expectedState && npiState && expectedState !== npiState);

    return NextResponse.json({
      ok: true,
      status: stateMismatch ? "state_mismatch" : "matched",
      npi: rawNpi,
      providerName: providerName || `NPI ${rawNpi}`,
      taxonomy: primaryTax.desc || "Licensed Healthcare Provider",
      npiState,
      npiLicenseOnFile: primaryTax.license || null,
      registryStatus: basic.status || "A",
      message: stateMismatch
        ? `CMS NPPES record matched (${npiState}), which differs from selected issuing state (${expectedState}). Flagged for admin review.`
        : `CMS NPPES active record matched (${npiState || "US"}). Ready for State Board review.`,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        status: "error",
        error: "Could not reach CMS NPPES right now. Credential queued for admin review.",
      },
      { status: 504 },
    );
  }
}
