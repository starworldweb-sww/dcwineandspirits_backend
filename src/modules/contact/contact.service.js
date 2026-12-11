import { transporter } from "../../config/nodemiller.js";
import ExcelJS from "exceljs"; // already installed if bulkorderhelper.js uses it
import { cleanpayload, saveBulkOrder } from "../bulkorderr/bulkorderr.service.js";
// import { saveBulkOrder } from "../bulkorderr/bulkorderr.service.js";
// ---- Excel template layout (change here if the template changes) ----
const FIRST_RECIPIENT_ROW = 10; // header is on row 9, data starts on row 10
const LAST_RECIPIENT_ROW = 25; // instructions are in C26, so recipients stop at row 25

// Step A: read the text of a cell safely.
// Excel cells can hold plain text, numbers, hyperlinks (emails), formulas or rich text.
const cellText = (cell) => {
  const value = cell?.value;
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if (Array.isArray(value.richText))
      return value.richText.map((p) => p.text).join("");
    if (value.text !== undefined) return String(value.text); // hyperlink
    if (value.result !== undefined) return String(value.result); // formula
    return "";
  }
  return String(value);
};

// Step B: read the uploaded Excel file (buffer) and return the data in the same
// shape the online form sends: { customer, rows, instructions }
const parseBulkOrderXlsx = async (fileBuffer) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(fileBuffer);

  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error("The Excel file has no sheet");

  const readCell = (address) => cellText(sheet.getCell(address)).trim();

  // Customer fields are in C3:C7
  const customer = {
    name: readCell("C3"),
    email: readCell("C4"),
    mobile: readCell("C5"),
    company: readCell("C6"),
    billing: readCell("C7"),
  };

  // Recipient table: columns row 9 ke header NAAM se dhundhe jaate hain,
  // isliye naya template (Recipient Company Name) aur purana, dono chalenge.
  // New:  A Sr.No | B Recipient | C Recipient Company | D Address | E Mobile | F Product | G Message | H Remarks
  // Old:  A Sr.No | B Recipient | C Address | D Mobile | E Product | F Message | G Remarks
  const headers = {};
  sheet.getRow(9).eachCell((cell, colNumber) => {
    headers[colNumber] = cellText(cell).trim().toLowerCase();
  });

  const findCol = (test, fallback) => {
    const hit = Object.keys(headers).find((n) => test(headers[n]));
    return hit ? Number(hit) : fallback;
  };

  const hasRecipientCompany = Object.values(headers).some((h) => h.includes("company"));

  const col = {
    recipient: findCol((h) => h.includes("recipient") && !h.includes("company"), 2),
    company: findCol((h) => h.includes("company"), null),
    address: findCol((h) => h.includes("address"), hasRecipientCompany ? 4 : 3),
    mobile: findCol((h) => h.includes("mobile"), hasRecipientCompany ? 5 : 4),
    product: findCol((h) => h.includes("product"), hasRecipientCompany ? 6 : 5),
    message: findCol((h) => h.includes("message"), hasRecipientCompany ? 7 : 6),
    remarks: findCol((h) => h.includes("remark"), hasRecipientCompany ? 8 : 7),
  };

  const rows = [];
  for (
    let rowNumber = FIRST_RECIPIENT_ROW;
    rowNumber <= LAST_RECIPIENT_ROW;
    rowNumber++
  ) {
    const excelRow = sheet.getRow(rowNumber);
    const read = (c) => (c ? cellText(excelRow.getCell(c)).trim() : "");
    const recipientRow = {
      recipient: read(col.recipient),
      company: read(col.company),
      address: read(col.address),
      mobile: read(col.mobile),
      product: read(col.product),
      message: read(col.message),
      remarks: read(col.remarks),
    };

    // Skip completely empty rows (the template has blank rows)
    const isEmptyRow = Object.values(recipientRow).every((v) => v === "");
    if (isEmptyRow) continue;

    rows.push(recipientRow);
  }

  return { customer, rows, instructions: readCell("C26") };
};

const FONT_STACK = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const COLOR_MAROON = "#98022e";
const COLOR_LIGHT = "#eeeeee";
const COLOR_WHITE = "#ffffff";

export const contactServices = async (data) => {
  const contact_data = await transporter.sendMail({
    from: `${data?.email} <${data?.email}>`,
    to: "contact@dcwineandspirits.com",
    subject: ` New Contact Form Submission from ${data?.email}`,
    html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: 0 auto; background-color: #f4f4f4; padding: 30px;">
            
            <!-- Card Wrapper -->
            <div style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08);">
                
                <!-- Header Banner -->
                <div style="background: linear-gradient(135deg, #080808, #202020); padding: 30px 35px;">
                    <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: 0.5px;">
                         DC Wine & Spirits
                    </h1>
                    <p style="margin: 6px 0 0; color: rgba(255,255,255,0.85); font-size: 14px;">
                        New Contact Form Submission
                    </p>
                </div>

                <!-- Body -->
                <div style="padding: 30px 35px;">

                    <p style="margin: 0 0 24px; color: #555; font-size: 15px;">
                        You have received a new message from the contact form. Details are below:
                    </p>

                    <div style="display: flex; align-items: center; background: #f5f5f5; border-left: 4px solid #555555; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
    <span style="font-size: 20px; margin-right: 14px;">👤</span>
    <div>
        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 800;">Name</p>
        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${data?.name}</p>
    </div>
</div>
                    <!-- Info Card: Email -->
<div style="display: flex; align-items: center; background: #f5f5f5; border-left: 4px solid #555555; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
    <span style="font-size: 20px; margin-right: 14px;">✉️</span>
    <div>
        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 800;">Email Address</p>
        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${data?.email}</p>
    </div>
</div>

<!-- Info Card: Mobile -->
<div style="display: flex; align-items: center; background: #f5f5f5; border-left: 4px solid #555555; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
    <span style="font-size: 20px; margin-right: 14px;">📱</span>
    <div>
        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 800;">Mobile Number</p>
        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${data?.phone}</p>
    </div>
</div>

<!-- Message Box -->
<div style="background: #f5f5f5; border: 1px solid #dddddd; border-left: 4px solid #555555; border-radius: 8px; padding: 18px 20px; margin-top: 6px;">
    <p style="margin: 0 0 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 800;">💬 Message</p>
    <p style="margin: 0; font-size: 15px; color: #444; line-height: 1.7; white-space: pre-wrap;">${data?.message}</p>
</div>

                    <!-- CTA Button -->
                    <div style="text-align: center; margin-top: 28px;">
                        <a href="mailto:${data?.email}" 
                           style="display: inline-block; background: linear-gradient(135deg, #000000, #2d2d2d); color: #ffffff; text-decoration: none; padding: 13px 32px; border-radius: 50px; font-size: 15px; font-weight: 600; letter-spacing: 0.5px;">
                            Reply to ${data?.email}
                        </a>
                    </div>

                </div>

                <!-- Footer -->
                <div style="background: #f0f0f0; padding: 16px 35px; text-align: center; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; font-size: 12px; color: #aaa;">
                        This email was sent from the contact form at 
                        <a href="https://dcwineandspirits.com/" style="color: #7b2d8b; text-decoration: none;">wineandchampagnegifts.com</a>
                    </p>
                </div>

            </div>
        </div>
    `,
    text: `
New Contact Form Submission - DC Wine & Spirits
=====================================================
Email:   ${data?.email}
Mobile:  ${data?.phone}
Message: ${data?.message}
=====================================================
Reply at: ${data?.email}
    `.trim(),
  });

  return contact_data;
};

// ---- helpers for bulk order ----
const httpError = (status, message) => {
  const err = new Error(message);
  err.status = status;
  return err;
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// "+1 (202) 459-8489" -> "2024598489"
const normalizeMobile = (value) => {
  let digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  return digits;
};

export const bulkOrderServices = async (data) => {
  // data: { name, email, mobile_no, file } — file comes from multer memoryStorage

  // Step 1: file must be there
  if (!data?.file?.buffer) {
    throw httpError(400, "Please upload the bulk order file");
  }

  // Step 2: read the Excel file
  let parsed;
  try {
    parsed = await parseBulkOrderXlsx(data.file.buffer);
  } catch (parseError) {
    console.error("Bulk order Excel parse error:", parseError);
    throw httpError(
      400,
      "Could not read the Excel file. Please upload the original bulk order form.",
    );
  }

  // Step 3: name / email / mobile typed in the popup win over the sheet values
  const customer = {
    ...parsed.customer,
    name: (data?.name || parsed.customer.name || "").trim(),
    email: (data?.email || parsed.customer.email || "").trim(),
    mobile: normalizeMobile(data?.mobile_no || parsed.customer.mobile),
    company: (data?.company_name || parsed.customer.company || "").trim(),

  };

  // Step 4: same validation as the online form
  const checked = cleanpayload({
    customer,
    rows: parsed.rows,
    instructions: parsed.instructions,
  });
  if (checked.error) {
    throw httpError(400, checked.error);
  }

  // Step 5: save to DB. If this fails we still send the emails (with the
  // Excel file attached) so the order is never lost.
  let orderNo;
  let dbSaved = true;
  try {
    const saved = await saveBulkOrder(checked.payload);
    orderNo = saved.orderNo;
  } catch (dbError) {
    dbSaved = false;
    console.error("Bulk order DB save error:", dbError, "Cause:", dbError.cause);
    // fallback reference so the emails still have an order number
    orderNo = `BO-UNSAVED-${Date.now()}`;
  }

  const name = escapeHtml(customer.name);
  const email = escapeHtml(customer.email);
  const mobile = escapeHtml(customer.mobile);
  const company = escapeHtml(customer.company);
  const fileName = escapeHtml(data.file.originalname);
  const recipientCount = parsed.rows.length;

  // What the customer sees: never show the internal "UNSAVED" reference
  const customerRef = dbSaved ? orderNo : "Pending";

  // Step 6: emails. A mail failure is logged but does not fail the request.
  let adminMail = null;
  let userMail = null;

  try {
    // ================= EMAIL 1: to DC Wine & Spirits team =================
    adminMail = await transporter.sendMail({
      from: `DC Wine & Spirits <contact@dcwineandspirits.com>`,
      replyTo: customer.email,
      to: "contact@dcwineandspirits.com",
      subject: `${dbSaved ? "" : "[NOT SAVED IN DB] "}New Bulk Order ${orderNo} from ${customer.name}`,
      attachments: [
        {
          filename: data.file.originalname,
          content: data.file.buffer,
        },
      ],
      html: `
        <div style="font-family: ${FONT_STACK}; max-width: 620px; margin: 0 auto; background-color: ${COLOR_LIGHT}; padding: 30px;">
            <div style="background-color: ${COLOR_WHITE}; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08);">

                <div style="background-color: ${COLOR_MAROON}; padding: 30px 35px;">
                    <h1 style="margin: 0; color: ${COLOR_WHITE}; font-size: 22px; font-weight: 700; letter-spacing: 0.5px;">
                        DC Wine &amp; Spirits
                    </h1>
                    <p style="margin: 6px 0 0; color: rgba(255,255,255,0.85); font-size: 14px;">
                        New Bulk Order Form Submission &middot; ${escapeHtml(orderNo)}
                    </p>
                </div>

                <div style="padding: 30px 35px;">
                    <p style="margin: 0 0 24px; color: #555; font-size: 15px;">
                        A customer has submitted a bulk order form. Details are below:
                    </p>

                    ${
                      dbSaved
                        ? ""
                        : `<div style="background:#fff3cd; border-left:4px solid #e0a800; border-radius:8px; padding:14px 18px; margin-bottom:14px; color:#7a5b00; font-size:14px;">
                        <strong>Heads up:</strong> this order could not be saved in the database. Please process it from the attached Excel file.
                    </div>`
                    }

                    <div style="background: ${COLOR_LIGHT}; border-left: 4px solid ${COLOR_MAROON}; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
                        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 700;">Order No</p>
                        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${escapeHtml(orderNo)}</p>
                    </div>

                    <div style="background: ${COLOR_LIGHT}; border-left: 4px solid ${COLOR_MAROON}; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
                        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 700;">Name</p>
                        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${name}</p>
                    </div>

                    ${
                      company
                        ? `<div style="background: ${COLOR_LIGHT}; border-left: 4px solid ${COLOR_MAROON}; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
                        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 700;">Company</p>
                        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${company}</p>
                    </div>`
                        : ""
                    }

                    <div style="background: ${COLOR_LIGHT}; border-left: 4px solid ${COLOR_MAROON}; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
                        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 700;">Email Address</p>
                        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${email}</p>
                    </div>

                    <div style="background: ${COLOR_LIGHT}; border-left: 4px solid ${COLOR_MAROON}; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
                        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 700;">Mobile Number</p>
                        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${mobile}</p>
                    </div>

                    <div style="background: ${COLOR_LIGHT}; border-left: 4px solid ${COLOR_MAROON}; border-radius: 8px; padding: 14px 18px; margin-bottom: 14px;">
                        <p style="margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 700;">Recipients</p>
                        <p style="margin: 4px 0 0; font-size: 15px; color: #333; font-weight: 500;">${recipientCount}</p>
                    </div>

                    <div style="background: ${COLOR_LIGHT}; border: 1px solid #dddddd; border-left: 4px solid ${COLOR_MAROON}; border-radius: 8px; padding: 18px 20px; margin-top: 6px;">
                        <p style="margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 700;">Attached File</p>
                        <p style="margin: 0; font-size: 15px; color: #444;">${fileName}</p>
                    </div>

                    <div style="text-align: center; margin-top: 28px;">
                        <a href="mailto:${email}"
                           style="display: inline-block; background-color: ${COLOR_MAROON}; color: ${COLOR_WHITE}; text-decoration: none; padding: 13px 32px; border-radius: 50px; font-size: 15px; font-weight: 600; letter-spacing: 0.5px;">
                            Reply to ${name}
                        </a>
                    </div>
                </div>

                <div style="background: ${COLOR_LIGHT}; padding: 16px 35px; text-align: center; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; font-size: 12px; color: #aaa;">
                        This email was sent from the bulk order form at
                        <a href="https://dcwineandspirits.com/" style="color: ${COLOR_MAROON}; text-decoration: none;">dcwineandspirits.com</a>
                    </p>
                </div>

            </div>
        </div>
    `,
      text: `
New Bulk Order Submission - DC Wine & Spirits
=====================================================
${dbSaved ? "" : "WARNING: NOT SAVED IN DATABASE - process from the attached file\n"}Order No:   ${orderNo}
Name:       ${customer.name}
Company:    ${customer.company || "-"}
Email:      ${customer.email}
Mobile:     ${customer.mobile}
Recipients: ${recipientCount}
File:       ${data.file.originalname}
=====================================================
Reply at: ${customer.email}
    `.trim(),
    });

    // ================= EMAIL 2: confirmation to the user =================
    userMail = await transporter.sendMail({
      from: `DC Wine & Spirits <contact@dcwineandspirits.com>`,
      to: customer.email,
      subject: dbSaved
        ? `We've received your bulk order request (${orderNo})`
        : `We've received your bulk order request`,
      html: `
        <div style="font-family: ${FONT_STACK}; max-width: 560px; margin: 0 auto; background-color: ${COLOR_LIGHT}; padding: 30px;">
            <div style="background-color: ${COLOR_WHITE}; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08);">

                <div style="background-color: ${COLOR_MAROON}; padding: 30px 35px;">
                    <h1 style="margin: 0; color: ${COLOR_WHITE}; font-size: 22px; font-weight: 700; letter-spacing: 0.5px;">
                        DC Wine &amp; Spirits
                    </h1>
                    <p style="margin: 6px 0 0; color: rgba(255,255,255,0.85); font-size: 14px;">
                        Bulk Order Request Received &middot; ${escapeHtml(customerRef)}
                    </p>
                </div>

                <div style="padding: 30px 35px;">
                    <p style="margin: 0 0 16px; color: #333; font-size: 16px; font-weight: 600;">
                        Hi ${name},
                    </p>
                    <p style="margin: 0 0 20px; color: #555; font-size: 15px; line-height: 1.6;">
                        Thank you for submitting your bulk order form. Our team has received your
                        request (<strong>${escapeHtml(customerRef)}</strong>) and will review it shortly.
                        We'll get back to you at <strong>${email}</strong> or call you at
                        <strong>${mobile}</strong> within 24 hours.
                    </p>

                    <div style="background: ${COLOR_LIGHT}; border-left: 4px solid ${COLOR_MAROON}; border-radius: 8px; padding: 16px 20px; margin-top: 10px;">
                        <p style="margin: 0; font-size: 13px; color: #666; line-height: 1.6;">
                            If you have any urgent questions in the meantime, feel free to reach us at
                            <a href="mailto:contact@dcwineandspirits.com" style="color: ${COLOR_MAROON}; text-decoration: none; font-weight: 600;">contact@dcwineandspirits.com</a>
                            or call <strong>(202) 459-8489</strong>.
                        </p>
                    </div>
                </div>

                <div style="background: ${COLOR_LIGHT}; padding: 16px 35px; text-align: center; border-top: 1px solid #e0e0e0;">
                    <p style="margin: 0; font-size: 12px; color: #aaa;">
                        DC Wine &amp; Spirits &middot;
                        <a href="https://dcwineandspirits.com/" style="color: ${COLOR_MAROON}; text-decoration: none;">dcwineandspirits.com</a>
                    </p>
                </div>

            </div>
        </div>
    `,
      text: `
Hi ${customer.name},

Thank you for submitting your bulk order form. Our team has received your
request (${customerRef}) and will review it shortly. We'll get back to you at
${customer.email} or call you at ${customer.mobile} within 24 hours.

Questions in the meantime? Reach us at contact@dcwineandspirits.com or
call (202) 459-8489.

— DC Wine & Spirits
    `.trim(),
    });
  } catch (mailError) {
    console.error("Bulk order mail error:", orderNo, "dbSaved:", dbSaved, mailError);
  }

  // Step 7: done
  return { orderNo, dbSaved, adminMail, userMail };
};