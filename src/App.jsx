import { useState, useRef } from "react";

const emptyFields = {
  tenantName: "", tenantGender: "male", tenantNationality: "", tenantPassport: "",
  tenantPhone: "", tenantMobile: "", tenantEmail: "",
  apartmentNumber: "", propertyNumber: "", rentalMonths: "6",
  startDate: "", endDate: "", moveInDate: "",
  earlyEntry: false, earlyEntryPaymentDate: "",
  monthlyRent: "", monthlyRentWords: "",
  proratedRent: "", proratedRentWords: "", proratedPeriodStart: "", proratedPeriodEnd: "",
  proratedMonthEs: "", proratedMonthEn: "", proratedYear: "2026",
  internetCableAmount: "100.00", internetCableWords: "CIEN DOLARES",
  electricityAmount: "100.00", electricityWords: "CIEN DOLARES",
  securityDeposit: "", securityDepositWords: "",
  totalAtSigning: "", totalAtSigningWords: "",
  signatureDayNumber: "", signatureDayWord: "", signatureMonth: "", signatureMonthEn: "", signatureYear: "2026",
  occupants: "1", pets: false,
  additionalResident1Name: "", additionalResident1Passport: "", additionalResident1Gender: "female", additionalResident1Nationality: "",
  additionalResident2Name: "", additionalResident2Passport: "",
};

const steps = ["Upload", "Review & Edit", "Preview & Download", "Send"];

const fmt = v => v || "___________";
const fmtMoney = v => v ? "US$ " + parseFloat(v).toFixed(2) : "___________";

const fmtDateEs = d => {
  if (!d) return "___________";
  try {
    const dt = new Date(d + "T12:00:00");
    const months = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
    return dt.getDate() + " de " + months[dt.getMonth()] + " de " + dt.getFullYear();
  } catch { return d; }
};

const fmtDateEn = d => {
  if (!d) return "___________";
  try { return new Date(d + "T12:00:00").toLocaleDateString("en-US", { year:"numeric", month:"long", day:"numeric" }); }
  catch { return d; }
};

const monthsWordEs = m => {
  const map = {"1":"un (1)","2":"dos (2)","3":"tres (3)","4":"cuatro (4)","5":"cinco (5)",
    "6":"seis (6)","7":"siete (7)","8":"ocho (8)","9":"nueve (9)","10":"diez (10)",
    "11":"once (11)","12":"doce (12)"};
  return map[String(m)] || String(m);
};

const monthsWordEn = m => {
  const map = {"1":"one (1)","2":"two (2)","3":"three (3)","4":"four (4)","5":"five (5)",
    "6":"six (6)","7":"seven (7)","8":"eight (8)","9":"nine (9)","10":"ten (10)",
    "11":"eleven (11)","12":"twelve (12)"};
  return map[String(m)] || String(m);
};

export default function App() {
  const [step, setStep] = useState(0);
  const [fields, setFields] = useState(emptyFields);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const [error, setError] = useState("");
  const [sendLoading, setSendLoading] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sent, setSent] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [apiKey, setApiKey] = useState(() => localStorage.getItem("anthropic_api_key") || "");
  const fileRef = useRef();

  const saveApiKey = key => {
    setApiKey(key);
    localStorage.setItem("anthropic_api_key", key);
  };

  const handleFile = async file => {
    if (!file) return;
    if (!apiKey) { setError("Please enter your Anthropic API key above first."); return; }
    setLoading(true); setError("");
    setLoadingMsg("Reading applicant form...");
    try {
      const base64 = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result.split(",")[1]);
        r.onerror = () => rej(new Error("Read failed"));
        r.readAsDataURL(file);
      });
      setLoadingMsg("Extracting fields with AI...");
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
        body: JSON.stringify({
          model: "claude-sonnet-4-5", max_tokens: 1500,
          messages: [{ role: "user", content: [
            { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } },
            { type: "text", text: "Extract all fields from this applicant form. Return ONLY a JSON object (no markdown) with these keys: tenantName, tenantGender (male/female), tenantNationality, tenantPassport, tenantPhone, tenantMobile, tenantEmail, apartmentNumber, propertyNumber (33+apt), rentalMonths, startDate (YYYY-MM-DD), endDate (YYYY-MM-DD), moveInDate (YYYY-MM-DD), monthlyRent, monthlyRentWords (Spanish caps), proratedRent, proratedRentWords (Spanish caps), proratedPeriodStart, proratedPeriodEnd, proratedMonthEs, proratedMonthEn, proratedYear, internetCableAmount, internetCableWords, electricityAmount, electricityWords, securityDeposit, securityDepositWords (Spanish caps), totalAtSigning, totalAtSigningWords (Spanish caps), signatureDayNumber, signatureDayWord (Spanish caps), signatureMonth (Spanish), signatureMonthEn, signatureYear, occupants, pets (boolean), additionalResident1Name, additionalResident1Passport, additionalResident1Gender (male/female), additionalResident1Nationality, additionalResident2Name, additionalResident2Passport." }
          ]}]
        })
      });
      const data = await resp.json();
      if (data.error) throw new Error(data.error.message);
      const raw = data.content?.map(i => i.text || "").join("") || "{}";
      const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
      setFields(f => ({ ...f, ...parsed }));
      setStep(1);
    } catch (e) { setError("Could not extract fields: " + e.message + ". Please fill in manually."); setStep(1); }
    setLoading(false);
  };

  const buildContractHtml = () => {
    const f = fields;
    const genderEs = f.tenantGender === "female" ? "mujer" : "varón";
    const genderEn = f.tenantGender === "female" ? "female" : "male";
    const mwEs = monthsWordEs(f.rentalMonths || "6");
    const mwEn = monthsWordEn(f.rentalMonths || "6");

    const coTenantEs = f.additionalResident1Name
      ? ", y <b>" + f.additionalResident1Name + "</b>, " + (f.additionalResident1Gender === "female" ? "mujer" : "varón") + ", <b>" + (f.additionalResident1Nationality || fmt(f.tenantNationality)) + "</b>, mayor de edad, con pasaporte número <b>" + fmt(f.additionalResident1Passport) + "</b>,"
      : "";
    const coTenantEn = f.additionalResident1Name
      ? ", and <b>" + f.additionalResident1Name + "</b>, " + (f.additionalResident1Gender === "female" ? "female" : "male") + ", <b>" + (f.additionalResident1Nationality || fmt(f.tenantNationality)) + "</b>, of legal age, with passport number <b>" + fmt(f.additionalResident1Passport) + "</b>,"
      : "";

    const residentsEs = ["<b>" + fmt(f.tenantName) + "</b> con Pasaporte # <b>" + fmt(f.tenantPassport) + "</b>"];
    const residentsEn = ["<b>" + fmt(f.tenantName) + "</b> with Passport # <b>" + fmt(f.tenantPassport) + "</b>"];
    if (f.additionalResident1Name) {
      residentsEs.push("<b>" + f.additionalResident1Name + "</b> con Pasaporte/Cédula # <b>" + (f.additionalResident1Passport || "___") + "</b>");
      residentsEn.push("<b>" + f.additionalResident1Name + "</b> with Passport/ID # <b>" + (f.additionalResident1Passport || "___") + "</b>");
    }
    if (f.additionalResident2Name) {
      residentsEs.push("<b>" + f.additionalResident2Name + "</b> con Pasaporte/Cédula # <b>" + (f.additionalResident2Passport || "___") + "</b>");
      residentsEn.push("<b>" + f.additionalResident2Name + "</b> with Passport/ID # <b>" + (f.additionalResident2Passport || "___") + "</b>");
    }

    const ppEs = fmt(f.proratedPeriodStart) + "-" + fmt(f.proratedPeriodEnd) + " de " + (f.proratedMonthEs || "___") + " de " + (f.proratedYear || "2026");
    const ppEn = (f.proratedMonthEn || "___") + " " + fmt(f.proratedPeriodStart) + (f.proratedPeriodStart ? "th" : "") + " - " + fmt(f.proratedPeriodEnd) + (f.proratedPeriodEnd ? "st" : "") + ", " + (f.proratedYear || "2026");

    const earlyDateEs = f.earlyEntryPaymentDate ? fmtDateEs(f.earlyEntryPaymentDate) : fmtDateEs(f.startDate);
    const earlyDateEn = f.earlyEntryPaymentDate ? fmtDateEn(f.earlyEntryPaymentDate) : fmtDateEn(f.startDate);

    const sigEs = fmt(f.signatureDayWord) + " (" + fmt(f.signatureDayNumber) + ") días del mes de " + fmt(f.signatureMonth) + " de dos mil " + (f.signatureYear === "2026" ? "veintiséis" : f.signatureYear === "2025" ? "veinticinco" : f.signatureYear || "2026") + " (" + fmt(f.signatureYear) + ")";
    const sigEn = (f.signatureDayNumber ? f.signatureDayNumber + "th" : "___") + " day of " + (f.signatureMonthEn || fmt(f.signatureMonth)) + " of two thousand " + (f.signatureYear === "2026" ? "twenty-six" : f.signatureYear === "2025" ? "twenty-five" : f.signatureYear || "2026") + " (" + fmt(f.signatureYear) + ")";

    const c6Es = f.earlyEntry
      ? "<b>SEXTA:</b> Las partes convienen que el canon de arrendamiento pactado por el alquiler del apartamento objeto del presente contrato y durante todo el tiempo del mismo, será de <b>" + fmt(f.monthlyRentWords) + " (" + fmtMoney(f.monthlyRent) + ") MENSUALES,</b> y este canon de arrendamiento deberá ser pagado entre los días <b>uno (1) al cinco (5) de cada mes</b>. No obstante, lo anterior, las partes han acordado que el <b>" + earlyDateEs + "</b> se pagará adicional de la renta de este mes, la suma de <b>" + fmt(f.proratedRentWords) + " (" + fmtMoney(f.proratedRent) + ")</b> como prorrateo del canon de arrendamiento para el periodo que transcurre del <b>" + ppEs + "</b>. Para la firma del presente contrato <b>EL ARRENDATARIO</b> tendrá que consignar el monto correspondiente al primer (1er) mes de renta, el último mes de renta y el depósito de seguridad que es equivalente a un (1) mes de renta y el prorrateo del canon de arrendamiento. Para efectos del cálculo se necesitará pagar la suma equivalente a tres (3) meses de renta y el prorrateo al momento de la firma del presente contrato, es decir, la suma de <b>" + fmt(f.totalAtSigningWords) + " (" + fmtMoney(f.totalAtSigning) + "),</b> el dinero pagado por adelantado, con excepción del depósito de seguridad, no es reembolsable y solo será aplicado a lo descrito anteriormente. De igual forma, el presente contrato podrá ser renovado, previo acuerdo y por escrito entre las partes, al menos treinta (30) días antes de vencer el término del contrato, o salvo que alguna de las partes notifique a la otra su intención de no renovarlo con el mismo término de anticipación. En caso de renovación acordada entre ambas partes, <b>EL ARRENDADOR</b> declara y <b>EL ARRENDATARIO</b> así lo acepta, que el último mes de renta pagado en el contrato de arrendamiento, si aplica, será aplicado como último mes de renta establecido en la adenda de renovación. Si <b>EL ARRENDATARIO</b> decide terminar la relación antes del plazo pactado, perderá el 100% del depósito y las sumas abonadas por adelantado, como penalidad al incumplimiento del contrato."
      : "<b>SEXTA:</b> Las partes convienen que el canon de arrendamiento pactado por el alquiler del apartamento objeto del presente contrato y durante todo el tiempo del mismo, será de <b>" + fmt(f.monthlyRentWords) + " (" + fmtMoney(f.monthlyRent) + ") MENSUALES,</b> y este canon de arrendamiento deberá ser pagado entre los días <b>uno (1) al cinco (5) de cada mes</b>. No obstante, lo anterior, las partes han acordado que <b>EL ARRENDATARIO</b> pagará la suma de <b>" + fmt(f.proratedRentWords) + " (" + fmtMoney(f.proratedRent) + ")</b> como prorrateo del canon de arrendamiento para el periodo que transcurre del <b>" + ppEs + "</b>. <b>Dicho monto prorrateado contara como el pago correspondiente al primer mes de renta.</b> Cabe destacar que, dentro de la renta mensual antes descrita, la suma de <b>" + fmt(f.internetCableWords) + " (" + fmtMoney(f.internetCableAmount) + ")</b> serán para el pago del internet y cable y además <b>" + fmt(f.electricityWords) + " (" + fmtMoney(f.electricityAmount) + "),</b> serán destinados para el pago del servicio de electricidad. En caso de que las sumas antes descritas no cubran la factura de cable, internet y electricidad, <b>EL ARRENDATARIO</b> declara y acepta que será responsable de realizar el pago por la diferencia. Si la factura de electricidad es menor a la suma de <b>" + fmt(f.electricityWords) + " (" + fmtMoney(f.electricityAmount) + "),</b> el remanente no será transferido al siguiente mes. Para la firma del presente contrato <b>EL ARRENDATARIO</b> tendrá que consignar el monto correspondiente al último mes de renta, el depósito de seguridad que es equivalente a un (1) mes de renta y el prorrateo del primer mes de renta. Para efectos del cálculo se necesitará pagar la suma equivalente a dos (2) meses de renta y el prorrateo del primer mes al momento de la firma del presente contrato, es decir, la suma de <b>" + fmt(f.totalAtSigningWords) + " (" + fmtMoney(f.totalAtSigning) + "),</b> el dinero pagado por adelantado, con excepción del depósito de seguridad, no es reembolsable y solo será aplicado a lo descrito anteriormente. De igual forma, el presente contrato podrá ser renovado, previo acuerdo y por escrito entre las partes, al menos treinta (30) días antes de vencer el término del contrato. Si <b>EL ARRENDATARIO</b> decide terminar la relación antes del plazo pactado, perderá el 100% del depósito y las sumas abonadas por adelantado, como penalidad al incumplimiento del contrato.";

    const c6En = f.earlyEntry
      ? "<b>SIXTH:</b> The parties agree that the apartment's rent payment agreed under this contract and during the entire validity of same, shall be <b>" + fmt(f.monthlyRentWords) + " (" + fmtMoney(f.monthlyRent) + ") PER MONTH,</b> and this rent payment shall be paid from the <b>First (1st) day to the Fifth (5th) day of each month</b>. Notwithstanding the foregoing, the parties have agreed that on <b>" + earlyDateEn + "</b>, in addition to the rent of this month, <b>THE LESSEE</b> shall pay the sum of <b>" + fmt(f.proratedRentWords) + " (" + fmtMoney(f.proratedRent) + ")</b> as prorated rental fee for the period from <b>" + ppEn + "</b>. Upon signature of this contract <b>THE LESSEE</b> shall pay the amount corresponding to the first (1st) month's rent, the last month's rent, the security deposit which is equivalent to one (1) month's rent and the prorated rental fee. For purposes of the calculation, it is required to pay a sum equivalent to three (3) months' rent and the prorated amount upon signing of this contract, i.e. the sum of <b>" + fmt(f.totalAtSigningWords) + " (" + fmtMoney(f.totalAtSigning) + "),</b> the payments made in advance, with exception of the security deposit, are non-refundable and will only be applied as described above. Likewise, this contract may be renewed prior to an agreement and by written between parties, at least thirty (30) days before the end of the lease. If <b>THE LESSEE</b> decides to terminate this contract before the agreed period, he shall lose 100% of the deposit and the advance payments, as a penalty for the breach of the contract."
      : "<b>SIXTH:</b> The parties agree that the apartment's rent payment agreed under this contract and during the entire validity of same, shall be <b>" + fmt(f.monthlyRentWords) + " (" + fmtMoney(f.monthlyRent) + ") PER MONTH,</b> and this rent payment shall be paid from the <b>First (1st) day to the Fifth (5th) day of each month</b>. Notwithstanding the foregoing, the parties have agreed that <b>THE LESSEE</b> must pay the amount of <b>" + fmt(f.proratedRentWords) + " (" + fmtMoney(f.proratedRent) + "),</b> as prorated rental fee for the period from <b>" + ppEn + "</b>. <b>Said prorated amount counts as payment for the first month of rent.</b> It should be noted that within the monthly rent described above, the sum of <b>" + fmt(f.internetCableWords) + " (" + fmtMoney(f.internetCableAmount) + ")</b> is for the payment of the internet and cable tv and also <b>" + fmt(f.electricityWords) + " (" + fmtMoney(f.electricityAmount) + ")</b> is intended to pay for the electricity service. In case these sums do not cover the cable tv, internet and electricity bill, <b>THE LESSEE</b> declares and accepts that he will be responsible for making the payment for the difference. If the electricity bill is less than the sum of <b>" + fmt(f.electricityWords) + " (" + fmtMoney(f.electricityAmount) + "),</b> the remainder will not be rolled over to the following month. Upon signature of this contract <b>THE LESSEE</b> shall pay the amount corresponding to last month's rent, the security deposit which is equivalent to one (1) month's rent and the prorated amount of the first month's rent, i.e. the sum of <b>" + fmt(f.totalAtSigningWords) + " (" + fmtMoney(f.totalAtSigning) + "),</b> the payments made in advance, with exception of the security deposit, are non-refundable. If <b>THE LESSEE</b> decides to terminate this contract before the agreed period, he shall lose 100% of the deposit and the advance payments, as a penalty for the breach of the contract.";

    const html = "<!DOCTYPE html><html><head><meta charset='utf-8'><title>Lease Contract</title><style>body{font-family:'Times New Roman',serif;font-size:10pt;margin:1.8cm 2cm;}h1{font-size:11pt;text-align:center;text-transform:uppercase;letter-spacing:1px;margin-bottom:10px;}table{width:100%;border-collapse:collapse;margin-bottom:0;}td{border:1px solid #666;padding:5px 7px;vertical-align:top;width:50%;font-size:9.5pt;line-height:1.5;}.hd{background:#efefef;font-weight:bold;text-align:center;font-size:10pt;}.hd2{background:#f5f5f5;font-weight:bold;font-size:9.5pt;}b{font-weight:bold;}.sig-line{border-top:1px solid #000;width:200px;margin:28px 0 4px;}.footer{font-size:8pt;color:#888;text-align:center;margin-top:16px;}.co{font-size:10.5pt;font-weight:bold;text-align:center;text-transform:uppercase;}.addr{font-size:8pt;color:#555;text-align:center;margin-bottom:10px;}hr{border:none;border-top:1.5px solid #111;margin:8px 0;}</style></head><body>"
      + "<div class='co'>Panama Property Rentals, Corp.</div>"
      + "<div class='addr'>Punta Pacífica, Calle Punta Colón, Edificio TOC, Planta Baja · Panamá, República de Panamá · Tel: (507) 202-0859</div>"
      + "<hr/><h1>Contrato de Arrendamiento / Lease Contract</h1>"
      + "<table>"
      + "<tr><td class='hd'>CONTRATO DE ARRENDAMIENTO</td><td class='hd'>LEASE CONTRACT</td></tr>"
      + "<tr>"
      + "<td>Entre los suscritos a saber <b>RENEE MONIQUE CANDANEDO HERNÁNDEZ</b>, mujer, Panameña, mayor de edad, portadora de la cédula número <b>8-856-2243</b>, quien actúa debidamente autorizada para este acto mediante Acta de la Junta de Accionistas de la sociedad <b>PANAMA PROPERTY RENTALS, CORP.</b>, debidamente constituida de conformidad con las leyes de la República de Panamá inscrita al Folio No. 731495 de la sección Mercantil del Registro Público, con <b>RUC No. 1948969-1-731495 DV 39</b> y que en lo sucesivo se denominará <b>EL ARRENDADOR</b>; y por la otra, <b>" + fmt(f.tenantName) + "</b>, " + genderEs + ", <b>" + fmt(f.tenantNationality) + "</b>, mayor de edad, con pasaporte número <b>" + fmt(f.tenantPassport) + "</b>" + coTenantEs + " quien actúa en su propio nombre y representación, quien en lo sucesivo se denominará <b>EL ARRENDATARIO</b>, han convenido en celebrar el presente contrato de arrendamiento de bien inmueble, sujeto a las siguientes cláusulas:</td>"
      + "<td>The undersigned to wit: <b>RENEE MONIQUE CANDANEDO HERNÁNDEZ</b>, female, Panamanian, of legal age, bearer of the ID number <b>8-856-2243</b>, who acts duly authorized for this act through the Minutes of the Shareholders' Meeting of <b>PANAMA PROPERTY RENTALS, CORP.</b>, corporation duly registered in accordance with the laws of the Republic of Panama, registered in Micro Jacket No. <b>731495</b> of the Mercantile Section of the Public Registry, with <b>RUC No. 1948969-1-731495 DV 39</b>, hereinafter referred to as <b>\"THE LESSOR\"</b> on one hand, and on the other, <b>" + fmt(f.tenantName) + "</b>, " + genderEn + ", <b>" + fmt(f.tenantNationality) + "</b>, of legal age, with passport number <b>" + fmt(f.tenantPassport) + "</b>" + coTenantEn + " acting on their own behalf, hereinafter referred to as <b>\"THE LESSEE\"</b>, have agreed to sign this real estate lease contract, subject to the following clauses:</td>"
      + "</tr>"
      + "<tr><td class='hd2' colspan='2'><b>CLAUSULAS: / CLAUSES:</b></td></tr>"
      + "<tr><td><b>PRIMERA:</b> Declara <b>EL ARRENDADOR</b>, y <b>EL ARRENDATARIO</b> así lo reconoce, que se encuentra debidamente autorizado para este acto, de conformidad y en debido cumplimiento a un Contrato de Administración de Propiedad anterior, por medio del cual el Propietario de la Unidad autoriza expresamente a <b>EL ARRENDADOR</b> para realizar todos los actos concernientes a la administración del apartamento, incluyendo pero sin limitar, firma de contrato, recolección de canon de arrendamiento, pagos de utilidad y servicios.</td><td><b>FIRST: THE LESSOR</b> declares, and <b>THE LESSEE</b> thus acknowledges, that he is duly authorized for this act, in accordance and in due compliance with a previous Property Management Agreement, through which the Owner of the Unit expressly authorizes <b>THE LESSOR</b> to perform all acts related to the administration of the apartment, including, but not limited to, signing the contract, collecting the rental fee, utility and service payments.</td></tr>"
      + "<tr><td><b>SEGUNDA: EL ARRENDADOR</b> se compromete a dar en arrendamiento a <b>EL ARRENDATARIO</b> y este a su vez se obliga a tomar en arrendamiento el apartamento número <b>" + fmt(f.apartmentNumber) + "</b> del Edificio <b>P.H. TOC</b>, ubicado en <b>PUNTA PACÍFICA</b>, Corregimiento de <b>SAN FRANCISCO</b>, Distrito y Provincia de Panamá, el cual corresponde a la Finca Número <b>" + fmt(f.propertyNumber) + "</b>, Con código de Ubicación Numero <b>8708</b>, Sección de Propiedad Horizontal del Registro Público, que de ahora en adelante será denominado como <b>EL APARTAMENTO.</b></td><td><b>SECOND: THE LESSOR</b> undertakes to lease <b>THE LESSEE</b> and the latter in turn commits to lease the apartment number <b>" + fmt(f.apartmentNumber) + "</b> in Building <b>P.H. TOC</b>, located in <b>PUNTA PACÍFICA</b>, Jurisdiction of <b>SAN FRANCISCO</b>, District and Province of Panama referenced as Property number <b>" + fmt(f.propertyNumber) + "</b>, with Location Code Number <b>8708</b>, Horizontal Property Section of the Public Registry, hereinafter referred to as <b>THE APARTMENT.</b></td></tr>"
      + "<tr><td><b>TERCERA:</b> Declara que <b>EL ARRENDADOR</b> que <b>EL ARRENDATARIO</b> podrá hacer uso de <b>UN (1)</b> espacio de estacionamiento, de acuerdo a los términos y condiciones del reglamento de propietarios del P.H. TOC.</td><td><b>THIRD: THE LESSOR</b> declares that <b>THE LESSEE</b> can use <b>ONE (1)</b> parking space according to the terms and conditions of the P.H. TOC owner's regulations.</td></tr>"
      + "<tr><td><b>CUARTA:</b> Declara <b>EL ARRENDADOR</b> que a la fecha y por este medio da en arrendamiento a <b>EL ARRENDATARIO, EL APARTAMENTO. EL ARRENDATARIO</b> se compromete a dar uso a <b>EL APARTAMENTO</b> con la diligencia de un buen padre de familia, a no realizar actividades que atenten contra la moral y las buenas costumbres, a no afectar la paz y convivencia de su entorno; y a utilizarlo <b>solamente</b> con el propósito de vivienda y para <b>ningún</b> propósito comercial. Además, está estrictamente prohibido subarrendar a terceras personas. El descubrimiento de cualquier infracción de subarrendamiento, incluida la publicación de anuncios de alquileres a corto plazo en los sitios web, tales como: Airbnb, HomeAway, Vacation Rental By Owner (VRBO), entre otros, se considera un incumplimiento de contrato y <b>EL ARRENDADOR</b> podrá rescindir el contrato unilateralmente, sin necesidad de resolución judicial y sin derecho a cualquier reclamación o excepción por parte de <b>EL ARRENDATARIO</b> quien no quedará en ningún momento eximido de sus obligaciones adquiridas mediante el presente contrato.</td><td><b>FOURTH: THE LESSOR</b> states that to this date and hereby this document he leases <b>THE APARTMENT</b> to <b>THE LESSEE</b>. <b>THE LESSEE</b> undertakes to use the property as a good Head of the Household, not to engage in activities that conflict with moral and good customs; not to affect peace and coexistence of its environment and use it <b>solely</b> for the purpose of housing and <b>not</b> for commercial purpose. In addition, it is strictly prohibited to sublease to third parties. The discovery of any sublease violation, including the publication of short term advertising on websites such as: Airbnb, HomeAway, Vacation Rental By Owner, among others is considered a breach of contract and <b>THE LESSOR</b> may terminate the contract unilaterally without previous judgment, and without claim or exception from <b>THE LESSEE</b>, who will not be exempted or relieved, at any time, of its obligations acquired through this contract.</td></tr>"
      + "<tr><td><b>QUINTA:</b> El término de este Contrato será de <b>" + mwEs + " meses</b>, contado a partir del <b>" + fmtDateEs(f.startDate) + "</b> hasta <b>" + fmtDateEs(f.endDate) + "</b>. La entrada a <b>EL APARTAMENTO</b> es el <b>" + fmtDateEs(f.moveInDate) + "</b>. Dado el caso que <b>EL ARRENDATARIO</b> requiera ocupar la unidad en una fecha anterior o posterior a la establecida, deberá pagar una prorrata en base a los días transcurridos hasta la fecha de inicio del presente contrato; sin perjuicio de que afecte o altere los <b>" + mwEs + " meses</b> señalados en la presente cláusula.</td><td><b>FIFTH:</b> The term of this Contract shall be <b>" + mwEn + " months</b> commencing on <b>" + fmtDateEn(f.startDate) + "</b>, until <b>" + fmtDateEn(f.endDate) + "</b>. The entry date to <b>THE APARTMENT</b> is <b>" + fmtDateEn(f.moveInDate) + "</b>. In the event <b>THE LESSEE</b> requires to occupy the unit on a date before or after to the established one, he shall pay on a pro rata basis the days elapsed until the starting date of this contract, without affecting or altering the <b>" + mwEn + " months</b> stated in this clause.</td></tr>"
      + "<tr><td>" + c6Es + "</td><td>" + c6En + "</td></tr>"
      + "<tr><td><b>SÉPTIMA: EL ARRENDATARIO</b> se obligará a hacer consignación de la garantía de seguridad equivalente a un (1) mes de renta, es decir, la suma de <b>" + fmt(f.securityDepositWords) + " (" + fmtMoney(f.securityDeposit) + "),</b> como se menciona en la cláusula anterior. Esta suma no devengará intereses y será entregada a <b>PANAMA PROPERTY RENTALS, CORP.,</b> a cuyo cargo estará su control y manejo y será devuelta a <b>EL ARRENDATARIO</b> al término del contrato de arrendamiento, dentro de los <b>quince (15) días</b> hábiles siguientes a la terminación del mismo. <b>EL ARRENDATARIO</b> no podrá utilizar el valor del Depósito, como pago equivalente a ningún mes de renta. Al momento de hacer la inspección de salida <b>EL ARRENDADOR</b> preparará un reporte con todas las observaciones que resulten de dicha inspección y el mismo será enviado a <b>EL ARRENDATARIO</b> para su revisión, firma y devolución en un término máximo de <b>cinco (5) días calendarios.</b></td><td><b>SEVENTH: THE LESSEE</b> is committed to pay a guarantee deposit equivalent to one (1) month rent, i.e. the amount of <b>" + fmt(f.securityDepositWords) + " (" + fmtMoney(f.securityDeposit) + "),</b> as mentioned in the clause above. This amount shall not accrue interest and shall be delivered to <b>PANAMA PROPERTY RENTALS, CORP.,</b> which shall be in charge of its control and management and shall be refunded to <b>THE LESSEE</b> within the following <b>fifteen (15) days</b> from the end of the lease contract. <b>THE LESSEE</b> shall not use the amount of the Deposit, as a payment equivalent to any month's rent. At the time of move out inspection <b>THE LESSOR</b> will prepare a report with all observations resulting from the inspection and it will be sent to <b>THE LESSEE</b> for review, sign and return within a maximum period of <b>five (5) calendar days.</b></td></tr>"
      + "<tr><td><b>OCTAVA:</b> El canon de arrendamiento será pagado entre los días <b>uno (1) al cinco (5) de cada mes.</b> El atraso en este pago dará por efecto un recargo del diez por ciento (10%) sobre el canon de arrendamiento. Después de un (1) mes de morosidad en el pago del canon de arrendamiento por parte de <b>EL ARRENDATARIO</b>, se procederá a hacer una desconexión de la tarjeta(s) de acceso correspondiente a <b>EL APARTAMENTO</b> hasta que <b>EL ARRENDATARIO</b> pueda hacer el pago de los cánones de arrendamiento y su recargo correspondiente. De existir morosidad por un período de dos (2) meses consecutivos del pago del canon de arrendamiento, <b>EL ARRENDADOR</b> podrá unilateralmente dar por terminado el presente contrato, sin necesidad de previo aviso o resolución judicial. En todo caso, todos los costos y costas provenientes de una reclamación judicial correrán por cuenta de <b>EL ARRENDATARIO.</b> En caso de que <b>EL ARRENDATARIO</b> mantenga alguna morosidad pasada, todo pago que éste realice será aplicado a dichas sumas adeudadas con anterioridad al mes de renta corriente, esto con la finalidad de que cualquier deuda quede debidamente cubierta y en orden.</td><td><b>EIGHTH:</b> This rent payment shall be paid from the <b>First (1st) day to the Fifth (5th) day of each month.</b> The delay in this payment shall result on ten percent (10%) surcharge on the rent payment. After one (1) month of delinquency in the payment of the rental fee by <b>THE LESSEE</b>, the access cards corresponding to <b>THE APARTMENT</b> will be disconnected until <b>THE LESSEE</b> is able to pay the rental fees and the corresponding surcharge. Having two (2) consecutive and completed delinquent months of rental fees, <b>THE LESSOR</b> may unilaterally terminate this Lease Contract without previous notice or judgment. In any case of legal claims, all legal fees and costs shall be covered by <b>THE LESSEE</b>. In the case that <b>THE LESSEE</b> maintains any pending payments of past due rents, any payment made will be applied to those sums owed prior to the current month due, this in order that any and all previous debts are settled and in order.</td></tr>"
      + "<tr><td><b>NOVENA: EL ARRENDATARIO</b> por este medio, se obliga a pagar el canon de arrendamiento durante todo el tiempo en que se mantenga vigente el presente contrato. El pago del canon de arrendamiento deberá ser efectuado a: Nombre de cuenta: <b>PANAMA PROPERTY RENTALS, CORP.</b> Número de cuenta: <b>03-97-01-107472-4</b> Nombre de Banco: <b>BANCO GENERAL</b> Tipo de cuenta: <b>CUENTA CORRIENTE.</b> Para Transferencias Internacionales: Banco Intermediario: <b>CITIBANK NEW YORK, N.Y.</b> SWIFT: <b>CITIUS33</b> ABA: <b>021000089</b> Banco Beneficiario: <b>BANCO GENERAL, S.A. - PANAMA</b> SWIFT: <b>BAGEPAPA</b>. Tel: (507) 303-7000. Beneficiario <b>PANAMA PROPERTY RENTALS CORP.</b> Cuenta <b>#03-97-01-107472-4.</b> Tel: (507)202-0859. <b>EL ARRENDATARIO</b> se compromete a enviar confirmación del pago, siempre que sea hecho por transferencia bancaria o por depósito directo.</td><td><b>NINTH: THE LESSEE</b> hereby undertakes to pay the rent payment while this contract remains in force. Payments to: <b>PANAMA PROPERTY RENTALS, CORP.</b> Account <b>#03-97-01-107472-4, BANCO GENERAL, CHECKING ACCOUNT.</b> International: <b>CITIBANK NEW YORK</b> SWIFT: <b>CITIUS33</b> ABA: <b>021000089</b>; Beneficiary: <b>BANCO GENERAL, S.A. - PANAMA</b> SWIFT: <b>BAGEPAPA.</b> Tel: (507) 303-7000 / (507) 202-0859. <b>THE LESSEE</b> agrees to send payment confirmation after each wire transfer or direct deposit.</td></tr>"
      + "<tr><td><b>DÉCIMA: EL ARRENDATARIO</b> se obliga a mantener <b>EL APARTAMENTO</b> en condiciones higiénicas y de seguridad adecuada y a permitir a <b>EL ARRENDADOR</b>, previa notificación, que realice inspecciones periódicas durante las horas diurnas.</td><td><b>TENTH: THE LESSEE</b> undertakes to preserve <b>THE APARTMENT</b> on clean and safety conditions and to allow <b>THE LESSOR,</b> upon prior notice, to conduct periodic inspections during daylight hours.</td></tr>"
      + "<tr><td><b>DÉCIMA PRIMERA: EL ARRENDATARIO</b> no podrá efectuar mejoras o modificaciones estructurales en el inmueble arrendado sin que medie autorización escrita de <b>EL ARRENDADOR.</b> No obstante, <b>EL ARRENDADOR</b> puede pedir a <b>EL ARRENDATARIO</b>, a la terminación del presente contrato, que entregue el inmueble en las mismas condiciones en que lo recibió, salvo el desgaste natural por el uso o la acción del tiempo.</td><td><b>ELEVENTH: THE LESSEE</b> shall not make any improvements or structural modifications to the leased property without a written consent by <b>THE LESSOR.</b> However, <b>THE LESSOR</b> may require <b>THE LESSEE</b>, at the termination of this lease contract, to deliver the property in the same condition he received it, except wear and tear due to use.</td></tr>"
      + "<tr><td><b>DÉCIMA SEGUNDA: EL ARRENDADOR</b> no será responsable por daños o perjuicios a mobiliarios, enseres y otras pertenencias de <b>EL ARRENDATARIO</b> que sean resultantes de casos fortuitos tales como: incendio, terremotos, tempestades, huracanes, tornados, inundaciones, hurto, robo, vandalismo. Cualquier daño de plomería tapada en la cocina o baños que sucedan por mal uso serán responsabilidad de <b>EL ARRENDATARIO</b>, al igual que el reemplazo de focos o baterías. Si la alarma de humo o monóxido de carbono es desactivada o alterada, se incurrirá en un cargo de <b>TRESCIENTOS DOLARES (US$ 300.00)</b> como penalidad.</td><td><b>TWELFTH: THE LESSOR</b> is not responsible for loss or damage to personal property of <b>THE LESSEE</b> resulting from acts of God such as fire, earthquakes, storms, hurricanes, tornadoes, floods, theft, robbery, or vandalism. Clogged pipe damage by misuse, bulb/battery replacement are <b>THE LESSEE's</b> responsibility. If the smoke or carbon monoxide alarm is deactivated or altered, <b>THE LESSEE</b> will incur in a charge of <b>THREE HUNDRED DOLLARS (US$ 300.00)</b> as a penalty.</td></tr>"
      + "<tr><td><b>DÉCIMA TERCERA: EL ARRENDADOR</b> autoriza a <b>EL ARRENDATARIO</b> para que utilice el inmueble arrendado para hospedar a sus familiares o invitados ocasionales. Declara <b>EL ARRENDATARIO</b> que las siguientes personas serán los residentes permanentes de <b>EL APARTAMENTO</b> durante la vigencia de este contrato:<br>" + residentsEs.join("<br>") + "<br>Si <b>EL ARRENDATARIO</b> tiene una o más mascotas, tendrá que hacer un depósito por mascota(s) de <b>QUINIENTOS DOLARES (US$ 500.00).</b> <b>EL ARRENDATARIO</b> acepta permitir a <b>EL ARRENDADOR,</b> previo notificación de cuarenta y ocho (48) horas, que realice inspecciones periódicas e idóneas para proveerle mantenimiento preventivo a los aires acondicionados, lavadora y secadora o cualquier otro bien mueble, el cual se realizará a costas de <b>EL ARRENDADOR.</b> Además, en caso de la venta de la unidad, <b>EL ARRENDADOR</b> se compromete a respetar la vigencia del contrato con <b>EL ARRENDATARIO</b>.</td><td><b>THIRTEENTH: THE LESSOR</b> authorizes <b>THE LESSEE</b> to accommodate family members or occasional guests. <b>THE LESSEE</b> declares that the following people will be permanent residents of <b>THE APARTMENT:</b><br>" + residentsEn.join("<br>") + "<br>Pets require a deposit of <b>FIVE HUNDRED DOLLARS (US$ 500.00)</b> per pet. <b>THE LESSEE</b> agrees to allow <b>THE LESSOR</b>, prior forty-eight (48) hours advance notice, to conduct inspections and allow preventive maintenance to the air conditioners, washer, dryer and appliances at <b>THE LESSOR's</b> expense. In the event of the sale of the unit, <b>THE LESSOR</b> undertakes to respect the validity of the contract with <b>THE LESSEE</b>.</td></tr>"
      + "<tr><td><b>DÉCIMA CUARTA:</b> Este contrato es el único instrumento que gobierna la relación contractual. Ninguna modificación será válida salvo que sea acordada por escrito y firmada por ambas partes.</td><td><b>FOURTEENTH:</b> This lease contract is the only instrument governing the contractual relationship. No modification is valid unless agreed in writing and signed by both parties.</td></tr>"
      + "<tr><td><b>DÉCIMA QUINTA: EL ARRENDADOR</b> se compromete a enviar copia electrónica del reglamento de co-propietario del PH TOC y <b>EL ARRENDATARIO</b> se compromete a leer, cumplir y respetar lo establecido en este documento.</td><td><b>FIFTEENTH: THE LESSOR</b> undertakes to send an electronic copy of the PH TOC joint-owner rules and <b>THE LESSEE</b> undertakes to read, fulfill and adhere to the provisions stated in this document.</td></tr>"
      + "<tr><td><b>DÉCIMA SEXTA: EL ARRENDADOR</b> paga los gastos por mantenimiento del edificio, lo cual incluye agua, servicio de seguridad y mantenimiento de áreas comunes.</td><td><b>SIXTEENTH: THE LESSOR</b> pays for building maintenance expenses, which include water service, security and common areas maintenance.</td></tr>"
      + "<tr><td><b>DÉCIMA SÉPTIMA:</b> Reconoce <b>EL ARRENDATARIO</b> que será responsable de todo servicio contratado incluyendo cable TV, internet y teléfono. De la misma forma correrá por cuenta de <b>EL ARRENDATARIO</b> el pago por el suministro de electricidad. Reconoce <b>EL ARRENDADOR</b> que será responsable de los servicios contratados por cable TV e internet y destinará la suma de <b>" + fmt(f.internetCableWords) + " (" + fmtMoney(f.internetCableAmount) + ")</b> al pago de estos servicios. De la misma forma, correrá por cuenta de <b>EL ARRENDADOR</b> el pago por el suministro de electricidad, destinando la suma de <b>" + fmt(f.electricityWords) + " (" + fmtMoney(f.electricityAmount) + ")</b> para el pago de este servicio. En caso de que las sumas antes descritas no cubran la factura, <b>EL ARRENDATARIO</b> será responsable de realizar el pago por la diferencia.</td><td><b>SEVENTEENTH: THE LESSEE</b> acknowledges being responsible for all contracted services including cable TV, internet and telephone. <b>THE LESSOR</b> shall assign <b>" + fmt(f.internetCableWords) + " (" + fmtMoney(f.internetCableAmount) + ")</b> for cable/internet and <b>" + fmt(f.electricityWords) + " (" + fmtMoney(f.electricityAmount) + ")</b> for electricity. Any excess is <b>THE LESSEE's</b> responsibility.</td></tr>"
      + "<tr><td><b>DÉCIMA OCTAVA: EL ARRENDATARIO</b> se compromete a devolver el inmueble en las mismas condiciones en que fue recibido. <b>EL ARRENDADOR</b> entrega el inmueble limpio, pintado, con A/C, cortinas, línea blanca completa y amoblado. Pérdida de llave principal: hasta <b>DOSCIENTOS DÓLARES ($200.00).</b> El inventario de los bienes formará parte integral del presente contrato y se denominará <b>ANEXO A.</b></td><td><b>EIGHTEENTH: THE LESSEE</b> undertakes to deliver the property under the same conditions it was received. <b>THE LESSOR</b> delivers the property cleaned, painted, with A/C, curtains, complete appliances and furnished. Lost main key: up to <b>TWO HUNDRED DOLLARS ($200.00).</b> Signed inventory shall constitute <b>ANNEX A.</b></td></tr>"
      + "<tr><td><b>DÉCIMA NOVENA: EL ARRENDADOR</b> atenderá las reparaciones del inmueble en un plazo no mayor de tres (3) días hábiles, salvo daños imputables a <b>EL ARRENDATARIO</b> por mal uso.</td><td><b>NINETEENTH: THE LESSOR</b> shall handle repairs within three (3) business days, unless attributable to <b>THE LESSEE's</b> misuse.</td></tr>"
      + "<tr><td><b>VIGÉSIMA: EL ARRENDATARIO</b> manifiesta que no es una figura políticamente expuesta y que los recursos utilizados no provienen de actividades ilícitas. Autoriza consultas a listas OFAC y de Naciones Unidas. <b>EL ARRENDADOR</b> declara que no firmará el contrato si <b>EL ARRENDATARIO</b> resultare como una persona restringida.</td><td><b>TWENTIETH: THE LESSEE</b> declares not being a politically exposed person and that funds are not from illegal activities. Authorizes OFAC and United Nations list checks. <b>THE LESSOR</b> declares that he will not sign the lease if <b>THE LESSEE</b> is found to be a restricted person.</td></tr>"
      + "<tr><td><b>VIGÉSIMA PRIMERA:</b> El incumplimiento de obligaciones por una parte no implica modificación del contrato ni renuncia a los derechos de la parte afectada.</td><td><b>TWENTY-FIRST:</b> Failure to enforce obligations does not constitute a modification of this contract or a waiver of the affected party's rights.</td></tr>"
      + "<tr><td><b>VIGÉSIMA SEGUNDA:</b> Si alguna estipulación resultare nula, dicha nulidad no invalidará el contrato en su totalidad.</td><td><b>TWENTY-SECOND:</b> If any provision is found null, such invalidity shall not invalidate the entire contract.</td></tr>"
      + "<tr><td><b>VIGÉSIMA TERCERA (NOTIFICACIÓN):</b><br><b>EL ARRENDADOR:</b> Renee Monique Candanedo Hernández<br>Edif. J.W. Marriott, Planta Baja, Local S-01, Punta Pacífica, Panamá<br>Tel: 836-5991<br>Reparaciones: cs1@puntapacificarealty.com<br>Pagos: pmfinance2@puntapacificarealty.com / pmfinance1@puntapacificarealty.com<br><br><b>EL ARRENDATARIO:</b> " + fmt(f.tenantName) + "<br>Tel: " + fmt(f.tenantMobile || f.tenantPhone) + "<br>Email: " + fmt(f.tenantEmail) + "</td>"
      + "<td><b>TWENTY-THIRD (NOTICE):</b><br><b>THE LESSOR:</b> Renee Monique Candanedo Hernández<br>J.W. Marriott Tower, Ground Level, Local S-01, Punta Pacifica, Panama<br>Tel: 836-5991<br>Repairs: cs1@puntapacificarealty.com<br>Payments: pmfinance2@puntapacificarealty.com / pmfinance1@puntapacificarealty.com<br><br><b>THE LESSEE:</b> " + fmt(f.tenantName) + "<br>Tel: " + fmt(f.tenantMobile || f.tenantPhone) + "<br>Email: " + fmt(f.tenantEmail) + "</td></tr>"
      + "<tr><td><b>VIGÉSIMA CUARTA:</b> En caso de modificación de la información de la cláusula anterior, la parte deberá notificar a la otra oportunamente.</td><td><b>TWENTY-FOURTH:</b> In the event of modifications to the previous clause's information, the party shall promptly notify the other.</td></tr>"
      + "<tr><td colspan='2' style='font-size:9pt;font-style:italic;background:#fafafa;'><b>LEY APLICABLE / APPLICABLE LAW:</b> Este Contrato se regirá por las leyes de la República de Panamá. / This Contract shall be governed by the laws of the Republic of Panama.<br><br>Para constancia se firma el mismo a los <b>" + sigEs + ".</b><br>For the record, signed on the <b>" + sigEn + ".</b></td></tr>"
      + "</table>"
      + "<table style='margin-top:12px;'><tr>"
      + "<td style='width:50%;border:1px solid #666;padding:10px 12px;'><b>EL ARRENDADOR / THE LESSOR</b><br><div style='border-top:1px solid #333;width:200px;margin:28px 0 4px;'></div><b>RENEE MONIQUE CANDANEDO HERNÁNDEZ</b><br><span style='font-size:9pt;'>8-856-2243</span><br><span style='font-size:9pt;'>PANAMA PROPERTY RENTALS, CORP.</span></td>"
      + "<td style='width:50%;border:1px solid #666;padding:10px 12px;'><b>EL ARRENDATARIO / THE LESSEE</b><br><div style='border-top:1px solid #333;width:200px;margin:28px 0 4px;'></div><b>" + fmt(f.tenantName).toUpperCase() + "</b><br><span style='font-size:9pt;'>" + fmt(f.tenantPassport) + "</span></td>"
      + "</tr></table>"
      + "<div class='footer'>PANAMA PROPERTY RENTALS, CORP. · CONFIDENTIAL · FOR LEGAL REVIEW</div>"
      + "</body></html>";

    return html;
  };

  const generateDocx = () => {
    const html = buildContractHtml();
    const blob = new Blob(['﻿', html], { type: "application/msword" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Lease_Contract_" + (fields.tenantName || "Tenant").replace(/\s+/g,"_") + "_TOC" + (fields.apartmentNumber || "") + ".doc";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSend = async () => {
    setSendLoading(true);
    setSendError("");
    try {
      const contractHtml = buildContractHtml();
      const f = fields;
      const summary = {
        tenantName: f.tenantName,
        apartmentNumber: f.apartmentNumber,
        rentalMonths: f.rentalMonths,
        startDate: f.startDate,
        endDate: f.endDate,
        monthlyRent: f.monthlyRent ? "US$ " + parseFloat(f.monthlyRent).toFixed(2) : "",
        totalAtSigning: f.totalAtSigning ? "US$ " + parseFloat(f.totalAtSigning).toFixed(2) : "",
      };
      const resp = await fetch("/api/send-contract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contractHtml, summary }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Send failed");
      setSent(true);
    } catch (e) {
      setSendError(e.message || "Failed to send. Please try again.");
    }
    setSendLoading(false);
  };

  const fldStyle = { marginBottom: 14 };
  const labelStyle = { display: "block", fontSize: 12, color: "#666", marginBottom: 4 };
  const inputStyle = { width: "100%", padding: "6px 8px", border: "1px solid #ddd", borderRadius: 4, fontSize: 13, boxSizing: "border-box" };

  const sections = [
    { title: "Tenant information", fields: [
      ["tenantName","Full name"], ["tenantPassport","Passport / ID"],
      ["tenantNationality","Nationality"], ["tenantGender","Gender","text",[{v:"male",l:"Male"},{v:"female",l:"Female"}]],
      ["tenantPhone","Phone"], ["tenantMobile","Mobile"],
      ["tenantEmail","Email","text",null,true],
    ]},
    { title: "Additional residents", fields: [
      ["additionalResident1Name","Resident 2 — Full name"], ["additionalResident1Passport","Resident 2 — Passport/ID"],
      ["additionalResident1Gender","Resident 2 — Gender","text",[{v:"male",l:"Male"},{v:"female",l:"Female"}]], ["additionalResident1Nationality","Resident 2 — Nationality"],
      ["additionalResident2Name","Resident 3 — Full name"], ["additionalResident2Passport","Resident 3 — Passport/ID"],
    ]},
    { title: "Property & lease term", fields: [
      ["apartmentNumber","Apartment number"], ["propertyNumber","Finca number (e.g. 335106)"],
      ["rentalMonths","Lease duration (months)"], ["startDate","Lease start date","date"],
      ["endDate","Lease end date","date"], ["moveInDate","Move-in date","date"],
    ]},
    { title: "Prorated period", fields: [
      ["proratedPeriodStart","Prorated start day (e.g. 15)"], ["proratedPeriodEnd","Prorated end day (e.g. 30)"],
      ["proratedMonthEs","Month in Spanish (e.g. junio)"], ["proratedMonthEn","Month in English (e.g. June)"],
      ["proratedYear","Year"], ["proratedRent","Prorated rent (US$)"],
      ["proratedRentWords","Prorated rent in Spanish caps","text",null,true],
    ]},
    { title: "Financial terms", fields: [
      ["monthlyRent","Monthly rent (US$)"], ["monthlyRentWords","Monthly rent in Spanish caps"],
      ["securityDeposit","Security deposit (US$)"], ["securityDepositWords","Deposit in Spanish caps"],
      ["totalAtSigning","Total at signing (US$)"], ["totalAtSigningWords","Total at signing in Spanish caps"],
      ["internetCableAmount","Cable/internet allowance (US$)"], ["internetCableWords","Cable/internet in Spanish caps"],
      ["electricityAmount","Electricity allowance (US$)"], ["electricityWords","Electricity in Spanish caps"],
    ]},
    { title: "Signature date", fields: [
      ["signatureDayNumber","Day number (e.g. 13)"], ["signatureDayWord","Day in Spanish caps (e.g. TRECE)"],
      ["signatureMonth","Month in Spanish (e.g. abril)"], ["signatureMonthEn","Month in English (e.g. April)"],
      ["signatureYear","Year"],
    ]},
  ];

  return (
    <div style={{ maxWidth: 700, margin: "0 auto", padding: "1.5rem 1rem", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ marginBottom: "1.5rem" }}>
        <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>Panama Property Rentals — Lease Generator</div>
        <div style={{ fontSize: 12, color: "#888", marginBottom: 12 }}>P.H. TOC, Punta Pacífica</div>
        <div style={{ background: "#f8f8f8", border: "1px solid #e0e0e0", borderRadius: 6, padding: "10px 12px" }}>
          <label style={{ ...labelStyle, marginBottom: 6 }}>Anthropic API Key (stored locally, never sent anywhere except Anthropic)</label>
          <input
            type="password"
            value={apiKey}
            onChange={e => saveApiKey(e.target.value)}
            placeholder="sk-ant-..."
            style={{ ...inputStyle, fontFamily: "monospace" }}
          />
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", marginBottom: "2rem" }}>
        {steps.map((s, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", flex: i < steps.length-1 ? 1 : "none" }}>
            <div style={{ width:28, height:28, borderRadius:"50%",
              background: i<step?"#d4edda":i===step?"#cce5ff":"#f0f0f0",
              border:"1px solid " + (i<step?"#b8dacc":i===step?"#b3d4ff":"#ddd"),
              display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:500,
              color: i<step?"#1a7a3c":i===step?"#0056b3":"#999", flexShrink:0
            }}>{i<step?"✓":i+1}</div>
            <span style={{ fontSize:12, marginLeft:6, color:i===step?"#111":"#888", whiteSpace:"nowrap", marginRight:6 }}>{s}</span>
            {i<steps.length-1 && <div style={{ flex:1, height:"1px", background:"#e0e0e0", margin:"0 8px" }}/>}
          </div>
        ))}
      </div>

      {step === 0 && (
        <div>
          <p style={{ fontSize:14, color:"#555", marginBottom:"1.5rem" }}>Upload the completed applicant information form (PDF). The AI will extract all fields automatically.</p>
          {loading ? (
            <div style={{ textAlign:"center", padding:"3rem 0" }}>
              <div style={{ fontSize:14, color:"#555", marginBottom:8 }}>{loadingMsg}</div>
              <div style={{ fontSize:12, color:"#999" }}>This may take a few seconds...</div>
            </div>
          ) : (
            <div onDragOver={e=>{e.preventDefault();setDragOver(true);}} onDragLeave={()=>setDragOver(false)}
              onDrop={e=>{e.preventDefault();setDragOver(false);handleFile(e.dataTransfer.files[0]);}}
              onClick={()=>fileRef.current.click()}
              style={{ border:"2px dashed " + (dragOver?"#0070f3":"#ccc"),
                borderRadius:8, padding:"3rem 2rem", textAlign:"center", cursor:"pointer",
                background:dragOver?"#f0f7ff":"#fafafa" }}>
              <div style={{ fontSize:36, marginBottom:12, color:"#bbb" }}>↑</div>
              <div style={{ fontWeight:500, marginBottom:6 }}>Drop applicant PDF here</div>
              <div style={{ fontSize:13, color:"#888" }}>or click to browse</div>
              <input ref={fileRef} type="file" accept=".pdf" style={{ display:"none" }} onChange={e=>handleFile(e.target.files[0])} />
            </div>
          )}
          {error && <p style={{ color:"#c00", fontSize:13, marginTop:12 }}>{error}</p>}
          <button style={{ marginTop:"1.5rem", fontSize:13, padding:"6px 14px", cursor:"pointer" }} onClick={()=>{setFields(emptyFields);setStep(1);}}>Skip — fill in manually</button>
        </div>
      )}

      {step === 1 && (
        <div>
          <p style={{ fontSize:14, color:"#555", marginBottom:"1.5rem" }}>Review and correct all extracted fields before generating the contract.</p>
          {sections.map(sec => (
            <div key={sec.title} style={{ background:"#fafafa", border:"1px solid #eee", borderRadius:8, padding:"1rem 1.25rem", marginBottom:"1.25rem" }}>
              <div style={{ fontSize:13, fontWeight:600, marginBottom:12, color:"#444" }}>{sec.title}</div>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0 16px" }}>
                {sec.fields.map(([k,label,type,opts,full]) => (
                  <div key={k} style={{ ...fldStyle, gridColumn: full ? "1 / -1" : undefined }}>
                    <label style={labelStyle}>{label}</label>
                    {opts ? (
                      <select value={fields[k] || ""} onChange={e => setFields(f => ({ ...f, [k]: e.target.value }))} style={inputStyle}>
                        {opts.map(o => <option key={o.v} value={o.v}>{o.l}</option>)}
                      </select>
                    ) : type === "checkbox" ? (
                      <label style={{ display:"flex", alignItems:"center", gap:8, fontSize:14 }}>
                        <input type="checkbox" checked={!!fields[k]} onChange={e => setFields(f => ({ ...f, [k]: e.target.checked }))} /> Yes
                      </label>
                    ) : (
                      <input type={type || "text"} value={fields[k] || ""} onChange={e => setFields(f => ({ ...f, [k]: e.target.value }))} style={inputStyle} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div style={{ background:"#fafafa", border:"1px solid #eee", borderRadius:8, padding:"1rem 1.25rem", marginBottom:"1.25rem" }}>
            <div style={{ fontSize:13, fontWeight:600, marginBottom:4, color:"#444" }}>Early entry</div>
            <div style={{ fontSize:12, color:"#888", marginBottom:12 }}>Enable when tenant moves in before the contract start date. Clause 6 will use 3-month + prorated formula.</div>
            <label style={{ display:"flex", alignItems:"center", gap:10, fontSize:13, cursor:"pointer",
              background: fields.earlyEntry ? "#e8f4fd" : "#fff",
              border:"1px solid " + (fields.earlyEntry ? "#90caf9" : "#ddd"),
              borderRadius:6, padding:"10px 14px", marginBottom: fields.earlyEntry ? 14 : 0
            }}>
              <input type="checkbox" checked={!!fields.earlyEntry} onChange={e => setFields(f => ({ ...f, earlyEntry: e.target.checked }))} />
              <div>
                <div style={{ fontWeight:500 }}>Tenant enters before contract start date</div>
                <div style={{ fontSize:11, color:"#777", marginTop:2 }}>
                  {fields.earlyEntry ? "Early entry active — Clause 6 will use 3-month + prorated formula" : "Standard move-in on contract start date"}
                </div>
              </div>
            </label>
            {fields.earlyEntry && (
              <div style={{ background:"#fff", border:"1px solid #90caf9", borderRadius:6, padding:"12px 14px" }}>
                <div style={{ fontWeight:500, marginBottom:8, fontSize:13 }}>Early entry amounts</div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0 16px" }}>
                  {[["earlyEntryPaymentDate","Date prorated is paid","date"],["proratedRent","Prorated rent (US$)"],
                    ["proratedRentWords","Prorated rent in Spanish caps","text",null,true],
                    ["totalAtSigning","Total at signing — 3 months + prorated (US$)"],
                    ["totalAtSigningWords","Total at signing in Spanish caps","text",null,true]
                  ].map(([k,label,type,,full]) => (
                    <div key={k} style={{ ...fldStyle, gridColumn: full ? "1 / -1" : undefined }}>
                      <label style={labelStyle}>{label}</label>
                      <input type={type||"text"} value={fields[k]||""} onChange={e=>setFields(f=>({...f,[k]:e.target.value}))} style={inputStyle}/>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div style={{ background:"#fafafa", border:"1px solid #eee", borderRadius:8, padding:"1rem 1.25rem", marginBottom:"1.25rem" }}>
            <div style={{ fontSize:13, fontWeight:600, marginBottom:12, color:"#444" }}>Occupants & pets</div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"0 16px" }}>
              <div style={fldStyle}><label style={labelStyle}>No. of occupants</label><input type="text" value={fields.occupants||""} onChange={e=>setFields(f=>({...f,occupants:e.target.value}))} style={inputStyle}/></div>
              <div style={fldStyle}><label style={labelStyle}>Has pets?</label><label style={{display:"flex",alignItems:"center",gap:8,fontSize:14}}><input type="checkbox" checked={!!fields.pets} onChange={e=>setFields(f=>({...f,pets:e.target.checked}))}/> Yes</label></div>
            </div>
          </div>

          <div style={{ display:"flex", gap:10 }}>
            <button onClick={()=>setStep(0)} style={{ padding:"8px 16px", cursor:"pointer" }}>Back</button>
            <button onClick={()=>setStep(2)} style={{ padding:"8px 16px", cursor:"pointer", background:"#0070f3", color:"#fff", border:"none", borderRadius:4 }}>Preview contract →</button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div>
          <p style={{ fontSize:14, color:"#555", marginBottom:"1rem" }}>Contract ready. Download as Word or send to Renee.</p>
          <div style={{ background:"#fafafa", border:"1px solid #eee", borderRadius:8, padding:"1rem 1.25rem", marginBottom:"1.25rem" }}>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, fontSize:13 }}>
              <div><span style={{ color:"#888" }}>Tenant</span><br/><strong>{fields.tenantName||"—"}</strong></div>
              <div><span style={{ color:"#888" }}>Passport</span><br/><strong>{fields.tenantPassport||"—"}</strong></div>
              <div><span style={{ color:"#888" }}>Unit</span><br/><strong>Apt. {fields.apartmentNumber||"—"}, P.H. TOC</strong></div>
              <div><span style={{ color:"#888" }}>Term</span><br/><strong>{fields.rentalMonths||"—"} months</strong></div>
              <div><span style={{ color:"#888" }}>Monthly rent</span><br/><strong>{fmtMoney(fields.monthlyRent)}</strong></div>
              <div><span style={{ color:"#888" }}>Total at signing</span><br/><strong>{fmtMoney(fields.totalAtSigning)}</strong></div>
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:10, background:"#fff", border:"1px solid #ddd", borderRadius:6, padding:"12px 16px", marginBottom:"1.25rem" }}>
            <div style={{ width:36, height:44, background:"#E6F1FB", borderRadius:4, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
              <span style={{ fontSize:10, fontWeight:600, color:"#0C447C" }}>DOC</span>
            </div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:13, fontWeight:500 }}>{"Lease_Contract_" + (fields.tenantName||"Tenant").replace(/\s+/g,"_") + "_TOC" + (fields.apartmentNumber||"") + ".doc"}</div>
              <div style={{ fontSize:12, color:"#888" }}>Official bilingual template · 24 clauses · Word document</div>
            </div>
            <button onClick={generateDocx} style={{ padding:"8px 14px", cursor:"pointer", background:"#0070f3", color:"#fff", border:"none", borderRadius:4, whiteSpace:"nowrap" }}>
              Download .doc
            </button>
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <button onClick={()=>setStep(1)} style={{ padding:"8px 16px", cursor:"pointer" }}>Edit fields</button>
            <button onClick={()=>setStep(3)} style={{ padding:"8px 16px", cursor:"pointer", background:"#28a745", color:"#fff", border:"none", borderRadius:4 }}>
              Send to legal →
            </button>
          </div>
        </div>
      )}

      {step === 3 && !sent && (
        <div>
          <p style={{ fontSize:14, color:"#555", marginBottom:"1rem" }}>Ready to send to Renee for legal review.</p>
          <div style={{ background:"#fafafa", border:"1px solid #eee", borderRadius:8, padding:"1rem 1.25rem", marginBottom:"1.25rem", fontSize:13 }}>
            <div style={{ display:"flex", gap:8, marginBottom:6 }}><span style={{ color:"#888", minWidth:80 }}>To</span><strong>renee@puntapacificarealty.com</strong></div>
            <div style={{ display:"flex", gap:8, marginBottom:6 }}><span style={{ color:"#888", minWidth:80 }}>Subject</span><strong>{"New lease contract — " + (fields.tenantName||"Tenant") + ", Apt. " + (fields.apartmentNumber||"—") + ", TOC"}</strong></div>
            <div style={{ display:"flex", gap:8 }}><span style={{ color:"#888", minWidth:80 }}>Attachment</span><strong>{"Lease_Contract_" + (fields.tenantName||"Tenant").replace(/\s+/g,"_") + "_TOC" + (fields.apartmentNumber||"") + ".doc"}</strong></div>
          </div>
          {sendError && <p style={{ color:"#c00", fontSize:13, marginTop:0, marginBottom:12 }}>{sendError}</p>}
          <div style={{ display:"flex", gap:10 }}>
            <button onClick={()=>setStep(2)} style={{ padding:"8px 16px", cursor:"pointer" }}>Back</button>
            <button onClick={handleSend} disabled={sendLoading} style={{ padding:"8px 16px", cursor:"pointer", background:"#28a745", color:"#fff", border:"none", borderRadius:4 }}>
              {sendLoading ? "Sending..." : "Confirm & Send"}
            </button>
          </div>
        </div>
      )}

      {step === 3 && sent && (
        <div style={{ textAlign:"center", padding:"3rem 1rem" }}>
          <div style={{ fontSize:48, marginBottom:16 }}>✓</div>
          <div style={{ fontWeight:500, fontSize:18, marginBottom:8 }}>Contract sent</div>
          <div style={{ fontSize:14, color:"#555", marginBottom:"2rem" }}>
            The lease contract for {fields.tenantName||"the tenant"} has been sent to renee@puntapacificarealty.com.
          </div>
          <button onClick={()=>{setFields(emptyFields);setStep(0);setSent(false);}} style={{ padding:"8px 18px", cursor:"pointer" }}>Start a new contract</button>
        </div>
      )}
    </div>
  );
}
