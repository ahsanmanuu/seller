import { Router } from "express";
import { validateRequest } from "../middleware/validateRequest.js";
import { strictWriteLimiter, publicApiLimiter } from "../middleware/rateLimit.js";
import { adminAuthMiddleware } from "../middleware/adminAuth.js";
import { ComplianceService } from "../services/complianceService.js";
import {
  consentUpdateSchema,
  dataExportRequestSchema,
  dataDeletionRequestSchema,
  dataDeletionConfirmSchema,
} from "../schemas/complianceSchemas.js";

export const complianceRouter = Router();

function requestContext(req: any) {
  return {
    ip: req.ip || req.socket?.remoteAddress,
    userAgent: req.headers["user-agent"],
  };
}

complianceRouter.post(
  "/consent",
  strictWriteLimiter,
  validateRequest({ body: consentUpdateSchema }),
  async (req, res) => {
    try {
      const record = await ComplianceService.recordConsent(req.body, requestContext(req));
      return res.status(201).json({
        success: true,
        consent: {
          id: record.id,
          storeId: record.storeId,
          marketingConsent: record.marketingConsent,
          analyticsConsent: record.analyticsConsent,
          necessaryConsent: record.necessaryConsent,
          policyVersion: record.policyVersion,
          createdAt: record.createdAt,
        },
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  }
);

complianceRouter.get(
  "/consent",
  publicApiLimiter,
  validateRequest({ query: dataExportRequestSchema }),
  async (req, res) => {
    const consent = ComplianceService.getConsent(String(req.query.storeId), String(req.query.email));
    return res.json({
      success: true,
      consent: consent
        ? {
            marketingConsent: consent.marketingConsent,
            analyticsConsent: consent.analyticsConsent,
            necessaryConsent: consent.necessaryConsent,
            policyVersion: consent.policyVersion,
            updatedAt: consent.createdAt,
          }
        : null,
    });
  }
);

complianceRouter.post(
  "/export",
  strictWriteLimiter,
  validateRequest({ body: dataExportRequestSchema }),
  async (req, res) => {
    const result = await ComplianceService.createExportRequest(
      req.body.storeId,
      req.body.email,
      requestContext(req)
    );
    return res.status(202).json({
      success: true,
      message: result.emailed
        ? "A secure download link has been sent to the email address on file."
        : "Export request created. Configure email delivery to send the secure link automatically.",
      expiresAt: result.expiresAt,
      ...(result.token ? { token: result.token } : {}),
    });
  }
);

complianceRouter.get("/export/:token", async (req, res) => {
  const result = await ComplianceService.buildExport(String(req.params.token));
  if (!result.ok) {
    return res.status(410).json({ success: false, error: result.reason });
  }
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Disposition", 'attachment; filename="sellerhub-data-export.json"');
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(200).send(JSON.stringify(result.data, null, 2));
});

complianceRouter.post(
  "/delete",
  strictWriteLimiter,
  validateRequest({ body: dataDeletionRequestSchema }),
  async (req, res) => {
    const result = await ComplianceService.createDeletionRequest(
      req.body.storeId,
      req.body.email,
      req.body.reason,
      requestContext(req)
    );
    return res.status(202).json({
      success: true,
      message: result.emailed
        ? "A confirmation link has been sent to the email address on file. Data will only be deleted after confirmation."
        : "Deletion confirmation created. Configure email delivery before launch so customers can confirm.",
      expiresAt: result.expiresAt,
      ...(result.token ? { token: result.token } : {}),
    });
  }
);

complianceRouter.get("/delete/confirm", publicApiLimiter, (req, res) => {
  const token = typeof req.query.token === "string" ? req.query.token : "";
  if (!token) return res.status(400).send("Missing deletion token");
  const safeToken = JSON.stringify(token);
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  return res.send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Confirm data deletion - SellerHub</title>
<style>body{font-family:system-ui,sans-serif;max-width:560px;margin:48px auto;padding:24px;color:#17202a}button{background:#dc2626;color:#fff;border:0;border-radius:10px;padding:12px 18px;font-weight:700;cursor:pointer}p{line-height:1.6}</style>
</head><body>
<h1>Confirm data deletion</h1>
<p>This will anonymize your personal data in this store. Tax and order records required by law are retained in anonymized form. This action cannot be undone.</p>
<button id="confirm">Permanently delete my personal data</button>
<p id="result" role="status"></p>
<script>
document.getElementById('confirm').addEventListener('click', async () => {
  const button = document.getElementById('confirm');
  const result = document.getElementById('result');
  button.disabled = true;
  result.textContent = 'Processing...';
  try {
    const response = await fetch('/api/compliance/delete/confirm', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({token: ${safeToken}})
    });
    const data = await response.json();
    result.textContent = response.ok ? 'Your data has been anonymized. You may now close this page.' : (data.error || 'Deletion failed.');
    if (!response.ok) button.disabled = false;
  } catch (error) {
    result.textContent = 'Deletion failed. Please try again later.';
    button.disabled = false;
  }
});
</script>
</body></html>`);
});

complianceRouter.post(
  "/delete/confirm",
  strictWriteLimiter,
  validateRequest({ body: dataDeletionConfirmSchema }),
  async (req, res) => {
    const result = await ComplianceService.confirmDeletion(req.body.token);
    if (!result.ok) return res.status(410).json({ success: false, error: result.reason });
    return res.json({
      success: true,
      requestId: result.requestId,
      anonymized: result.anonymized,
      message: "Personal data has been anonymized. Legally required order and tax records are retained in anonymized form.",
    });
  }
);

complianceRouter.get("/requests", adminAuthMiddleware, publicApiLimiter, (req, res) => {
  const storeId = typeof req.query.storeId === "string" ? req.query.storeId : undefined;
  return res.json({ success: true, requests: ComplianceService.listRequests(storeId) });
});
