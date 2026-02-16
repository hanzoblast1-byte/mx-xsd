export const schemaDescriptions: Record<string, string> = {
  'camt.026': 'Unable to Apply',
  'camt.027': 'Claim Non Receipt',
  'camt.028': 'Additional Payment Information',
  'camt.029': 'Resolution of Investigation',
  'camt.030': 'Notification of Case Assignment',
  'camt.031': 'Reject Investigation',
  'camt.032': 'Cancel Case Assignment',
  'camt.033': 'Request for Duplicate',
  'camt.034': 'Duplicate',
  'camt.035': 'Proprietary Format Investigation',
  'camt.036': 'Debit Authorisation Response',
  'camt.037': 'Debit Authorisation Request',
  'camt.038': 'Case Status Report Request',
  'camt.039': 'Case Status Report',
  'camt.055': 'Customer Payment Cancellation Request',
  'camt.056': 'FI to FI Payment Cancellation Request',
  'camt.087': 'Request to Modify Payment',
  'pacs.002': 'Payment Status Report',
  'pacs.003': 'FI to FI Customer Direct Debit',
  'pacs.004': 'Payment Return',
  'pacs.007': 'FI to FI Payment Reversal',
  'pacs.008': 'FI to FI Customer Credit Transfer',
  'pacs.009': 'Financial Institution Credit Transfer',
  'pacs.010': 'Financial Institution Direct Debit',
  'pacs.028': 'FI to FI Payment Status Request',
  'pacs.029': 'Status Report on Transaction',
  'pain.001': 'Customer Credit Transfer Initiation',
  'pain.002': 'Customer Payment Status Report',
  'pain.007': 'Customer Payment Reversal',
  'pain.008': 'Customer Direct Debit Initiation',
  'pain.009': 'Mandate Initiation Request',
  'pain.010': 'Mandate Amendment Request',
  'pain.011': 'Mandate Cancellation Request',
  'pain.012': 'Mandate Acceptance Report',
  'pain.013': 'Creditor Payment Activation Request',
  'pain.014': 'Creditor Payment Activation Request Status Report',
  'pain.017': 'Mandate Copy Request',
  'pain.018': 'Mandate Suspension Request',
};

export function getSchemaDescription(filename: string): string {
  // Extract messageId like "pacs.008" from "pacs.008.001.13.xsd"
  const match = filename.match(/^(\w+\.\d{3})/);
  if (match) {
    return schemaDescriptions[match[1]] || '';
  }
  return '';
}

export function parseSchemaFilename(filename: string) {
  const match = filename.match(/^(\w+)\.(\d{3})\.(\d{3})\.(\d{2})\.xsd$/);
  if (!match) return null;
  return {
    filename,
    name: filename.replace('.xsd', ''),
    category: match[1],
    messageId: `${match[1]}.${match[2]}`,
    version: `${match[3]}.${match[4]}`,
    description: schemaDescriptions[`${match[1]}.${match[2]}`] || '',
  };
}
