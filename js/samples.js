// Sample SWIFT messages for testing
export const sampleMessages = {
    // MT103 - Customer Credit Transfer
    mt103: `{1:F01BANKUS33AXXX0000000000}{2:I103BANKGB22XXXXN}{3:{108:REF123456}}{4:
:20:MT103REF001
:23B:CRED
:32A:240415USD10000,
:50K:/123456789
ACME CORPORATION
123 MAIN STREET
NEW YORK NY 10001
:52A://BANKUS33
:56A://CITIUS33
CITIBANK NA
NEW YORK
:57A://BANKGB22
BANK OF LONDON
:59:/987654321
GLOBAL TRADING LTD
45 LOMBARD STREET
LONDON EC3V 9AA
:70:/INV/2024-001
:71A:OUR
-}{5:{CHK:ABC123}}`,

    // MT103 with high-risk jurisdiction
    mt103HighRisk: `{1:F01BANKUS33AXXX0000000000}{2:I103BANKIR22XXXXN}{4:
:20:MT103HIGHRISK
:23B:CRED
:32A:240415EUR9500,
:50K:/555666777
TECH SOLUTIONS INC
500 INNOVATION DR
SAN FRANCISCO CA
:52A://BANKUS33
:56A://INTMDM00
MIDDLE EAST BANK
DUBAI UAE
:57A://BANKIR22
IRANIAN BANK
TEHRAN
:59:/888999000
PERSIAN TRADING
123 AZADI STREET
TEHRAN IRAN
:70:/CONTRACT/2024-456
:71A:SHA
-}`,

    // MT101 - Direct Debit
    mt101: `{1:F01BANKDE88AXXX0000000000}{2:I101BANKFR99XXXXN}{4:
:20:MT101REF001
:28D:1/1
:50H:/DE89370400440532013000
SCHMIDT GMBH
INDUSTRIESTRASSE 25
60314 FRANKFURT
GERMANY
:30:240415
:21:INV-2024-001
:32B:EUR50000,
:59:/FR1420041010050500013M02606
DUPONT ET CIE
12 RUE DE LA PAIX
75002 PARIS
FRANCE
:70:/INVOICE/2024-001
-}`,

    // MT202 - Bank Transfer
    mt202: `{1:F01BANKCH22AXXX0000000000}{2:I202BANKJP44XXXXN}{4:
:20:MT202BANK001
:21:NONREF
:13C:/CLEARTIME/0900+
:32A:240416USD250000,
:52A://BANKCH22
SWISS BANK
ZURICH
:56A://CITIUS33
CITIBANK NEW YORK
:57A://BANKJP44
MIZUHO BANK
TOKYO
:58A://INTBKJP0
INTERBANK JAPAN
:72:/BNF/SWIFT TRANSFER
-}`,

    // MT202 with round-tripping pattern
    mt202RoundTrip: `{1:F01BANKUS33AXXX0000000000}{2:I202BANKKY33XXXXN}{4:
:20:MT202ROUND01
:21:REF-ROUND
:32A:240417USD15000,
:52A://BANKUS33
US BANK NEW YORK
:56A://BANKKY33
CAYMAN ISLANDS BANK
GEORGE TOWN
:57A://BANKUS44
US BANK MIAMI
:58A://BANKUS33
US BANK NEW YORK
:72:/BNF/ROUND TRIP
-}`,

    // Pain.001 - Payment Initiation
    pain001: `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09"
          xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
          xsi:schemaLocation="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09 pain.001.001.09.xsd">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>MSG-PAIN-001-20240415</MsgId>
      <CreDtTm>2024-04-15T10:30:00</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <CtrlSum>25000.00</CtrlSum>
      <InitgPty>
        <Nm>ACME Corporation</Nm>
        <Id>
          <OrgId>
            <BICFI>ACMEUS33</BICFI>
          </OrgId>
        </Id>
      </InitgPty>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>PMT-INFO-001</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <ReqdExctnDt>2024-04-16</ReqdExctnDt>
      <Dbtr>
        <Nm>ACME Corporation</Nm>
        <PstlAdr>
          <AdrLine>123 Main Street</AdrLine>
          <AdrLine>New York NY 10001</AdrLine>
          <Ctry>US</Ctry>
        </PstlAdr>
        <Id>
          <OrgId>
            <BICFI>ACMEUS33</BICFI>
          </OrgId>
        </Id>
      </Dbtr>
      <DbtrAcct>
        <Id>
          <Othr>
            <Id>123456789</Id>
          </Othr>
        </Id>
      </DbtrAcct>
      <DbtrAgt>
        <FinInstnId>
          <BICFI>BANKUS33</BICFI>
          <Nm>Bank of America</Nm>
        </FinInstnId>
      </DbtrAgt>
      <CdtTrfTxInf>
        <Amt>
          <InstdAmt Ccy="USD">25000.00</InstdAmt>
        </Amt>
        <Cdtr>
          <Nm>Global Trading Ltd</Nm>
          <PstlAdr>
            <AdrLine>45 Lombard Street</AdrLine>
            <AdrLine>London EC3V 9AA</AdrLine>
            <Ctry>GB</Ctry>
          </PstlAdr>
          <Id>
            <OrgId>
              <BICFI>GTRDGB22</BICFI>
            </OrgId>
          </Id>
        </Cdtr>
        <CdtrAcct>
          <Id>
            <Othr>
              <Id>987654321</Id>
            </Othr>
          </Id>
        </CdtrAcct>
        <CdtrAgt>
          <FinInstnId>
            <BICFI>BANKGB22</BICFI>
            <Nm>Bank of London</Nm>
          </FinInstnId>
        </CdtrAgt>
        <RmtInf>
          <Ustrd>Invoice 2024-001</Ustrd>
        </RmtInf>
      </CdtTrfTxInf>
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>`,

    // Pacs.008 - Credit Transfer with multiple intermediaries (rapid movement)
    pacs008: `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.001.08"
          xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <FIToFICstmrCdtTrf>
    <GrpHdr>
      <MsgId>MSG-PACS-008-20240415</MsgId>
      <CreDtTm>2024-04-15T14:30:00</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <SttlmInf>
        <SttlmMtd>INDA</SttlmMtd>
      </SttlmInf>
    </GrpHdr>
    <CdtTrfTxInf>
      <PmtId>
        <InstrId>INST-2024-001</InstrId>
        <EndToEndId>E2E-2024-001</EndToEndId>
        <TxId>TX-PACS-008-001</TxId>
      </PmtId>
      <IntrBkSttlmAmt Ccy="EUR">9995.00</IntrBkSttlmAmt>
      <IntrBkSttlmDt>2024-04-15</IntrBkSttlmDt>
      <ChrgBr>SLEV</ChrgBr>
      <Dbtr>
        <Nm>Tech Innovations SA</Nm>
        <PstlAdr>
          <AdrLine>15 Avenue des Champs</AdrLine>
          <AdrLine>Paris 75008</AdrLine>
          <Ctry>FR</Ctry>
        </PstlAdr>
        <Id>
          <OrgId>
            <BICFI>TECHFR22</BICFI>
          </OrgId>
        </Id>
      </Dbtr>
      <DbtrAcct>
        <Id>
          <IBAN>FR1420041010050500013M02606</IBAN>
        </Id>
      </DbtrAcct>
      <DbtrAgt>
        <FinInstnId>
          <BICFI>BNPAFRPP</BICFI>
          <Nm>BNP Paribas</Nm>
        </FinInstnId>
      </DbtrAgt>
      <CdtrAgt>
        <FinInstnId>
          <BICFI>DEUTDEFF</BICFI>
          <Nm>Deutsche Bank</Nm>
        </FinInstnId>
      </CdtrAgt>
      <Cdtr>
        <Nm>Industrial Solutions GmbH</Nm>
        <PstlAdr>
          <AdrLine>25 Friedrichstrasse</AdrLine>
          <AdrLine>Berlin 10117</AdrLine>
          <Ctry>DE</Ctry>
        </PstlAdr>
        <Id>
          <OrgId>
            <BICFI>INDLDE22</BICFI>
          </OrgId>
        </Id>
      </Cdtr>
      <CdtrAcct>
        <Id>
          <IBAN>DE89370400440532013000</IBAN>
        </Id>
      </CdtrAcct>
      <RmtInf>
        <Ustrd>Payment for services Q1 2024</Ustrd>
      </RmtInf>
    </CdtTrfTxInf>
  </FIToFICstmrCdtTrf>
</Document>`,

    // Pacs.009 - Financial Institution Credit Transfer
    pacs009: `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.009.001.08"
          xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <FICdtTrf>
    <GrpHdr>
      <MsgId>MSG-PACS-009-20240415</MsgId>
      <CreDtTm>2024-04-15T16:45:00</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <SttlmInf>
        <SttlmMtd>CLRG</SttlmMtd>
      </SttlmInf>
    </GrpHdr>
    <CdtTrfTxInf>
      <PmtId>
        <InstrId>INST-FI-001</InstrId>
        <TxId>TX-FI-001</TxId>
      </PmtId>
      <IntrBkSttlmAmt Ccy="USD">500000.00</IntrBkSttlmAmt>
      <IntrBkSttlmDt>2024-04-15</IntrBkSttlmDt>
      <InstgAgt>
        <FinInstnId>
          <BICFI>CITIUS33</BICFI>
          <Nm>Citibank NA</Nm>
        </FinInstnId>
      </InstgAgt>
      <InstdAgt>
        <FinInstnId>
          <BICFI>HSBCGB22</BICFI>
          <Nm>HSBC Bank</Nm>
        </FinInstnId>
      </InstdAgt>
      <Dbtr>
        <FinInstnId>
          <BICFI>CITIUS33</BICFI>
          <Nm>Citibank NA</Nm>
          <PstlAdr>
            <AdrLine>388 Greenwich Street</AdrLine>
            <AdrLine>New York NY 10013</AdrLine>
            <Ctry>US</Ctry>
          </PstlAdr>
        </FinInstnId>
      </Dbtr>
      <DbtrAgt>
        <FinInstnId>
          <BICFI>CITIUS33</BICFI>
        </FinInstnId>
      </DbtrAgt>
      <CdtrAgt>
        <FinInstnId>
          <BICFI>HSBCGB22</BICFI>
        </FinInstnId>
      </CdtrAgt>
      <Cdtr>
        <FinInstnId>
          <BICFI>HSBCGB22</BICFI>
          <Nm>HSBC Bank</Nm>
          <PstlAdr>
            <AdrLine>8 Canada Square</AdrLine>
            <AdrLine>London E14 5HQ</AdrLine>
            <Ctry>GB</Ctry>
          </PstlAdr>
        </FinInstnId>
      </Cdtr>
    </CdtTrfTxInf>
  </FICdtTrf>
</Document>`,

    // Pacs.008 with rapid movement (4 jurisdictions)
    pacs008Rapid: `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.001.08">
  <FIToFICstmrCdtTrf>
    <GrpHdr>
      <MsgId>MSG-RAPID-001</MsgId>
      <CreDtTm>2024-04-15T10:00:00</CreDtTm>
    </GrpHdr>
    <CdtTrfTxInf>
      <PmtId>
        <TxId>TX-RAPID-001</TxId>
      </PmtId>
      <IntrBkSttlmAmt Ccy="USD">15000.00</IntrBkSttlmAmt>
      <IntrBkSttlmDt>2024-04-15</IntrBkSttlmDt>
      <Dbtr>
        <Nm>Singapore Traders Pte</Nm>
        <PstlAdr>
          <AdrLine>1 Raffles Place</AdrLine>
          <Ctry>SG</Ctry>
        </PstlAdr>
        <Id>
          <OrgId>
            <BICFI>TRADSG22</BICFI>
          </OrgId>
        </Id>
      </Dbtr>
      <DbtrAgt>
        <FinInstnId>
          <BICFI>DBSSSGSG</BICFI>
          <Nm>DBS Bank Singapore</Nm>
        </FinInstnId>
      </DbtrAgt>
      <IntrmyAgt1>
        <FinInstnId>
          <BICFI>CITIINBX</BICFI>
          <Nm>Citibank India</Nm>
        </FinInstnId>
      </IntrmyAgt1>
      <IntrmyAgt2>
        <FinInstnId>
          <BICFI>SCBLAEAD</BICFI>
          <Nm>Standard Chartered Dubai</Nm>
        </FinInstnId>
      </IntrmyAgt2>
      <IntrmyAgt3>
        <FinInstnId>
          <BICFI>SOGEFRPP</BICFI>
          <Nm>Societe Generale Paris</Nm>
        </FinInstnId>
      </IntrmyAgt3>
      <CdtrAgt>
        <FinInstnId>
          <BICFI>CHASGB2L</BICFI>
          <Nm>Chase Bank London</Nm>
        </FinInstnId>
      </CdtrAgt>
      <Cdtr>
        <Nm>London Export Ltd</Nm>
        <PstlAdr>
          <AdrLine>10 Downing Street</AdrLine>
          <Ctry>GB</Ctry>
        </PstlAdr>
        <Id>
          <OrgId>
            <BICFI>LONXGB22</BICFI>
          </OrgId>
        </Id>
      </Cdtr>
    </CdtTrfTxInf>
  </FIToFICstmrCdtTrf>
</Document>`,

    // Pain.001 with structuring
    pain001Structuring: `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>MSG-STRUCT-001</MsgId>
      <CreDtTm>2024-04-15T09:00:00</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <CtrlSum>9999.00</CtrlSum>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>PMT-STRUCT-001</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <ReqdExctnDt>2024-04-15</ReqdExctnDt>
      <Dbtr>
        <Nm>Cash Business LLC</Nm>
        <PstlAdr>
          <AdrLine>456 Money Street</AdrLine>
          <Ctry>US</Ctry>
        </PstlAdr>
        <Id>
          <OrgId>
            <BICFI>CASHUS33</BICFI>
          </OrgId>
        </Id>
      </Dbtr>
      <DbtrAcct>
        <Id>
          <Othr>
            <Id>111222333</Id>
          </Othr>
        </Id>
      </DbtrAcct>
      <CdtTrfTxInf>
        <Amt>
          <InstdAmt Ccy="USD">9999.00</InstdAmt>
        </Amt>
        <Cdtr>
          <Nm>Quick Payments Inc</Nm>
          <PstlAdr>
            <AdrLine>789 Fast Lane</AdrLine>
            <Ctry>US</Ctry>
          </PstlAdr>
          <Id>
            <OrgId>
              <BICFI>QUICUS44</BICFI>
            </OrgId>
          </Id>
        </Cdtr>
        <CdtrAcct>
          <Id>
            <Othr>
              <Id>444555666</Id>
            </Othr>
          </Id>
        </CdtrAcct>
        <RmtInf>
          <Ustrd>Structuring test payment</Ustrd>
        </RmtInf>
      </CdtTrfTxInf>
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>`
};

// Export getter function
export function getSampleMessages() {
    return Object.entries(sampleMessages).map(([key, content]) => ({
        id: key,
        name: `${key.toUpperCase()} Sample`,
        content
    }));
}