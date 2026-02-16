export interface XsdFileGroup {
  label: string;
  files: { value: string; label: string }[];
}

export const xsdFileGroups: XsdFileGroup[] = [
  {
    label: 'camt \u2014 Cash Management',
    files: [
      { value: '/xsd/camt.026.001.10.xsd', label: 'camt.026.001.10.xsd' },
      { value: '/xsd/camt.027.001.10.xsd', label: 'camt.027.001.10.xsd' },
      { value: '/xsd/camt.028.001.12.xsd', label: 'camt.028.001.12.xsd' },
      { value: '/xsd/camt.029.001.13.xsd', label: 'camt.029.001.13.xsd' },
      { value: '/xsd/camt.030.001.06.xsd', label: 'camt.030.001.06.xsd' },
      { value: '/xsd/camt.031.001.07.xsd', label: 'camt.031.001.07.xsd' },
      { value: '/xsd/camt.032.001.05.xsd', label: 'camt.032.001.05.xsd' },
      { value: '/xsd/camt.033.001.07.xsd', label: 'camt.033.001.07.xsd' },
      { value: '/xsd/camt.034.001.07.xsd', label: 'camt.034.001.07.xsd' },
      { value: '/xsd/camt.035.001.06.xsd', label: 'camt.035.001.06.xsd' },
      { value: '/xsd/camt.036.001.06.xsd', label: 'camt.036.001.06.xsd' },
      { value: '/xsd/camt.037.001.10.xsd', label: 'camt.037.001.10.xsd' },
      { value: '/xsd/camt.038.001.05.xsd', label: 'camt.038.001.05.xsd' },
      { value: '/xsd/camt.039.001.06.xsd', label: 'camt.039.001.06.xsd' },
      { value: '/xsd/camt.055.001.12.xsd', label: 'camt.055.001.12.xsd' },
      { value: '/xsd/camt.056.001.11.xsd', label: 'camt.056.001.11.xsd' },
      { value: '/xsd/camt.087.001.09.xsd', label: 'camt.087.001.09.xsd' },
    ]
  },
  {
    label: 'pacs \u2014 Payments Clearing & Settlement',
    files: [
      { value: '/xsd/pacs.002.001.12.xsd', label: 'pacs.002.001.12.xsd' },
      { value: '/xsd/pacs.002.001.15.xsd', label: 'pacs.002.001.15.xsd' },
      { value: '/xsd/pacs.003.001.11.xsd', label: 'pacs.003.001.11.xsd' },
      { value: '/xsd/pacs.004.001.14.xsd', label: 'pacs.004.001.14.xsd' },
      { value: '/xsd/pacs.007.001.13.xsd', label: 'pacs.007.001.13.xsd' },
      { value: '/xsd/pacs.008.001.13.xsd', label: 'pacs.008.001.13.xsd' },
      { value: '/xsd/pacs.009.001.12.xsd', label: 'pacs.009.001.12.xsd' },
      { value: '/xsd/pacs.010.001.06.xsd', label: 'pacs.010.001.06.xsd' },
      { value: '/xsd/pacs.028.001.06.xsd', label: 'pacs.028.001.06.xsd' },
      { value: '/xsd/pacs.029.001.02.xsd', label: 'pacs.029.001.02.xsd' },
    ]
  },
  {
    label: 'pain \u2014 Payments Initiation',
    files: [
      { value: '/xsd/pain.001.001.12.xsd', label: 'pain.001.001.12.xsd' },
      { value: '/xsd/pain.002.001.14.xsd', label: 'pain.002.001.14.xsd' },
      { value: '/xsd/pain.007.001.12.xsd', label: 'pain.007.001.12.xsd' },
      { value: '/xsd/pain.008.001.11.xsd', label: 'pain.008.001.11.xsd' },
      { value: '/xsd/pain.009.001.08.xsd', label: 'pain.009.001.08.xsd' },
      { value: '/xsd/pain.010.001.08.xsd', label: 'pain.010.001.08.xsd' },
      { value: '/xsd/pain.011.001.08.xsd', label: 'pain.011.001.08.xsd' },
      { value: '/xsd/pain.012.001.08.xsd', label: 'pain.012.001.08.xsd' },
      { value: '/xsd/pain.013.001.11.xsd', label: 'pain.013.001.11.xsd' },
      { value: '/xsd/pain.014.001.11.xsd', label: 'pain.014.001.11.xsd' },
      { value: '/xsd/pain.017.001.04.xsd', label: 'pain.017.001.04.xsd' },
      { value: '/xsd/pain.018.001.04.xsd', label: 'pain.018.001.04.xsd' },
    ]
  }
];

export const defaultFile = '/xsd/camt.035.001.06.xsd';
