/** States and union territories, as stored in business_profile.state (names match the jurisdiction table). */
export const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry']

/** Business structures (same values as the server's LEGAL_STRUCTURES). */
export const LEGAL_STRUCTURE_OPTIONS: [string, string][] = [
  ['proprietorship', 'Sole proprietorship'], ['partnership', 'Partnership firm'], ['LLP', 'LLP'], ['company', 'Private limited company'],
  ['opc', 'One Person Company'], ['public_company', 'Public limited company'], ['section8', 'Section 8 company'], ['trust', 'Trust'],
  ['society', 'Society'], ['cooperative', 'Cooperative'], ['other', 'Other'],
]
