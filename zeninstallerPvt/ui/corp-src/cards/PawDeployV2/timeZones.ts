/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// Windows name (what Azure takes), its main IANA zone, and the countries using it. From Unicode CLDR.
// Leaves out the British Columbia, Alberta and Manitoba zones, too new for Azure to surely accept.
const TIME_ZONES: readonly (readonly [windowsName: string, ianaName: string, countries: string])[] = [
  ["UTC-11", "Etc/GMT+11", "AS NU UM"],
  ["Aleutian Standard Time", "America/Adak", "US"],
  ["Hawaiian Standard Time", "Pacific/Honolulu", "CK PF US"],
  ["Marquesas Standard Time", "Pacific/Marquesas", "PF"],
  ["Alaskan Standard Time", "America/Anchorage", "US"],
  ["UTC-09", "Etc/GMT+9", "PF"],
  ["Pacific Standard Time", "America/Los_Angeles", "CA US"],
  ["Pacific Standard Time (Mexico)", "America/Tijuana", "MX"],
  ["UTC-08", "Etc/GMT+8", "PN"],
  ["Mountain Standard Time", "America/Denver", "CA MX US"],
  ["Mountain Standard Time (Mexico)", "America/Mazatlan", "MX"],
  ["US Mountain Standard Time", "America/Phoenix", "CA MX US"],
  ["Yukon Standard Time", "America/Whitehorse", "CA"],
  ["Canada Central Standard Time", "America/Regina", "CA"],
  ["Central America Standard Time", "America/Guatemala", "BZ CR EC GT HN NI SV"],
  ["Central Standard Time", "America/Chicago", "CA MX US"],
  ["Central Standard Time (Mexico)", "America/Mexico_City", "MX"],
  ["Cuba Standard Time", "America/Havana", "CU"],
  ["Easter Island Standard Time", "Pacific/Easter", "CL"],
  ["Eastern Standard Time", "America/New_York", "BS CA US"],
  ["Eastern Standard Time (Mexico)", "America/Cancun", "MX"],
  ["Haiti Standard Time", "America/Port-au-Prince", "HT"],
  ["SA Pacific Standard Time", "America/Bogota", "BR CA CO EC JM KY PA PE"],
  ["Turks And Caicos Standard Time", "America/Grand_Turk", "TC"],
  ["US Eastern Standard Time", "America/Indianapolis", "US"],
  ["Atlantic Standard Time", "America/Halifax", "BM CA GL"],
  ["Central Brazilian Standard Time", "America/Cuiaba", "BR"],
  ["SA Western Standard Time", "America/La_Paz", "AG AI AW BB BL BO BQ BR CA CW DM DO GD GP GY KN LC MF MQ MS PR SX TT VC VG VI"],
  ["Venezuela Standard Time", "America/Caracas", "VE"],
  ["Newfoundland Standard Time", "America/St_Johns", "CA"],
  ["Argentina Standard Time", "America/Buenos_Aires", "AR"],
  ["Bahia Standard Time", "America/Bahia", "BR"],
  ["E. South America Standard Time", "America/Sao_Paulo", "BR"],
  ["Magallanes Standard Time", "America/Punta_Arenas", "CL"],
  ["Montevideo Standard Time", "America/Montevideo", "UY"],
  ["Pacific SA Standard Time", "America/Santiago", "CL"],
  ["Paraguay Standard Time", "America/Asuncion", "PY"],
  ["SA Eastern Standard Time", "America/Cayenne", "AQ BR FK GF SR"],
  ["Saint Pierre Standard Time", "America/Miquelon", "PM"],
  ["Tocantins Standard Time", "America/Araguaina", "BR"],
  ["Greenland Standard Time", "America/Godthab", "GL"],
  ["UTC-02", "Etc/GMT+2", "BR GS"],
  ["Azores Standard Time", "Atlantic/Azores", "GL PT"],
  ["Cape Verde Standard Time", "Atlantic/Cape_Verde", "CV"],
  ["GMT Standard Time", "Europe/London", "ES FO GB GG IE IM JE PT"],
  ["Greenwich Standard Time", "Atlantic/Reykjavik", "BF CI GH GL GM GN GW IS LR ML MR SH SL SN TG"],
  ["Sao Tome Standard Time", "Africa/Sao_Tome", "ST"],
  ["Central Europe Standard Time", "Europe/Budapest", "AL CZ HU ME RS SI SK"],
  ["Central European Standard Time", "Europe/Warsaw", "BA HR MK PL"],
  ["Morocco Standard Time", "Africa/Casablanca", "EH MA"],
  ["Romance Standard Time", "Europe/Paris", "BE DK ES FR"],
  ["W. Central Africa Standard Time", "Africa/Lagos", "AO BJ CD CF CG CM DZ GA GQ NE NG TD TN"],
  ["W. Europe Standard Time", "Europe/Berlin", "AD AT CH DE GI IT LI LU MC MT NL NO SE SJ SM VA"],
  ["E. Europe Standard Time", "Europe/Chisinau", "MD"],
  ["Egypt Standard Time", "Africa/Cairo", "EG"],
  ["FLE Standard Time", "Europe/Kiev", "AX BG EE FI LT LV UA"],
  ["GTB Standard Time", "Europe/Bucharest", "CY GR RO"],
  ["Israel Standard Time", "Asia/Jerusalem", "IL"],
  ["Kaliningrad Standard Time", "Europe/Kaliningrad", "RU"],
  ["Libya Standard Time", "Africa/Tripoli", "LY"],
  ["Middle East Standard Time", "Asia/Beirut", "LB"],
  ["Namibia Standard Time", "Africa/Windhoek", "NA"],
  ["South Africa Standard Time", "Africa/Johannesburg", "BI BW CD LS MW MZ RW SZ ZA ZM ZW"],
  ["South Sudan Standard Time", "Africa/Juba", "SS"],
  ["Sudan Standard Time", "Africa/Khartoum", "SD"],
  ["West Bank Standard Time", "Asia/Hebron", "PS"],
  ["Arab Standard Time", "Asia/Riyadh", "BH KW QA SA YE"],
  ["Arabic Standard Time", "Asia/Baghdad", "IQ"],
  ["Belarus Standard Time", "Europe/Minsk", "BY"],
  ["E. Africa Standard Time", "Africa/Nairobi", "AQ DJ ER ET KE KM MG SO TZ UG YT"],
  ["Jordan Standard Time", "Asia/Amman", "JO"],
  ["Russian Standard Time", "Europe/Moscow", "RU UA"],
  ["Syria Standard Time", "Asia/Damascus", "SY"],
  ["Turkey Standard Time", "Europe/Istanbul", "TR"],
  ["Volgograd Standard Time", "Europe/Volgograd", "RU"],
  ["Iran Standard Time", "Asia/Tehran", "IR"],
  ["Arabian Standard Time", "Asia/Dubai", "AE OM"],
  ["Astrakhan Standard Time", "Europe/Astrakhan", "RU"],
  ["Azerbaijan Standard Time", "Asia/Baku", "AZ"],
  ["Caucasus Standard Time", "Asia/Yerevan", "AM"],
  ["Georgian Standard Time", "Asia/Tbilisi", "GE"],
  ["Mauritius Standard Time", "Indian/Mauritius", "MU RE SC"],
  ["Russia Time Zone 3", "Europe/Samara", "RU"],
  ["Saratov Standard Time", "Europe/Saratov", "RU"],
  ["Afghanistan Standard Time", "Asia/Kabul", "AF"],
  ["Ekaterinburg Standard Time", "Asia/Yekaterinburg", "RU"],
  ["Pakistan Standard Time", "Asia/Karachi", "PK"],
  ["Qyzylorda Standard Time", "Asia/Qyzylorda", "KZ"],
  ["West Asia Standard Time", "Asia/Tashkent", "AQ KZ MV TF TJ TM UZ"],
  ["India Standard Time", "Asia/Kolkata", "IN"],
  ["Sri Lanka Standard Time", "Asia/Colombo", "LK"],
  ["Nepal Standard Time", "Asia/Kathmandu", "NP"],
  ["Bangladesh Standard Time", "Asia/Dhaka", "BD BT"],
  ["Central Asia Standard Time", "Asia/Bishkek", "AQ CN IO KG"],
  ["Omsk Standard Time", "Asia/Omsk", "RU"],
  ["Myanmar Standard Time", "Asia/Yangon", "CC MM"],
  ["Altai Standard Time", "Asia/Barnaul", "RU"],
  ["N. Central Asia Standard Time", "Asia/Novosibirsk", "RU"],
  ["North Asia Standard Time", "Asia/Krasnoyarsk", "RU"],
  ["SE Asia Standard Time", "Asia/Bangkok", "AQ CX ID KH LA TH VN"],
  ["Tomsk Standard Time", "Asia/Tomsk", "RU"],
  ["W. Mongolia Standard Time", "Asia/Hovd", "MN"],
  ["China Standard Time", "Asia/Shanghai", "CN HK MO"],
  ["North Asia East Standard Time", "Asia/Irkutsk", "RU"],
  ["Singapore Standard Time", "Asia/Singapore", "BN ID MY PH SG"],
  ["Taipei Standard Time", "Asia/Taipei", "TW"],
  ["Ulaanbaatar Standard Time", "Asia/Ulaanbaatar", "MN"],
  ["W. Australia Standard Time", "Australia/Perth", "AU"],
  ["Aus Central W. Standard Time", "Australia/Eucla", "AU"],
  ["Korea Standard Time", "Asia/Seoul", "KR"],
  ["North Korea Standard Time", "Asia/Pyongyang", "KP"],
  ["Tokyo Standard Time", "Asia/Tokyo", "ID JP PW TL"],
  ["Transbaikal Standard Time", "Asia/Chita", "RU"],
  ["Yakutsk Standard Time", "Asia/Yakutsk", "RU"],
  ["AUS Central Standard Time", "Australia/Darwin", "AU"],
  ["E. Australia Standard Time", "Australia/Brisbane", "AU"],
  ["Vladivostok Standard Time", "Asia/Vladivostok", "RU"],
  ["West Pacific Standard Time", "Pacific/Port_Moresby", "AQ FM GU MP PG"],
  ["Cen. Australia Standard Time", "Australia/Adelaide", "AU"],
  ["AUS Eastern Standard Time", "Australia/Sydney", "AU"],
  ["Bougainville Standard Time", "Pacific/Bougainville", "PG"],
  ["Central Pacific Standard Time", "Pacific/Guadalcanal", "AQ FM NC SB VU"],
  ["Lord Howe Standard Time", "Australia/Lord_Howe", "AU"],
  ["Magadan Standard Time", "Asia/Magadan", "RU"],
  ["Russia Time Zone 10", "Asia/Srednekolymsk", "RU"],
  ["Sakhalin Standard Time", "Asia/Sakhalin", "RU"],
  ["Tasmania Standard Time", "Australia/Hobart", "AU"],
  ["Fiji Standard Time", "Pacific/Fiji", "FJ"],
  ["Norfolk Standard Time", "Pacific/Norfolk", "NF"],
  ["Russia Time Zone 11", "Asia/Kamchatka", "RU"],
  ["UTC+12", "Etc/GMT-12", "KI MH NR TV UM WF"],
  ["New Zealand Standard Time", "Pacific/Auckland", "AQ NZ"],
  ["Samoa Standard Time", "Pacific/Apia", "WS"],
  ["Tonga Standard Time", "Pacific/Tongatapu", "TO"],
  ["UTC+13", "Etc/GMT-13", "KI TK"],
  ["Chatham Islands Standard Time", "Pacific/Chatham", "NZ"],
  ["Line Islands Standard Time", "Pacific/Kiritimati", "KI"],
];

// Minutes from UTC in January and July, so daylight saving counts too.
function utcOffsets(ianaName: string): [january: number, july: number] {
  const format = new Intl.DateTimeFormat("en-US", { timeZone: ianaName, timeZoneName: "longOffset" });
  const year = new Date().getUTCFullYear();
  const offset = (month: number) => {
    const name = format.formatToParts(Date.UTC(year, month, 1)).find((part) => part.type === "timeZoneName")?.value ?? "";
    const match = /([+-])(\d+):(\d+)/.exec(name);
    return match ? (match[1] === "-" ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3])) : 0;
  };
  return [offset(0), offset(6)];
}

// The country's time zone; with several, the one closest to the browser's. An unknown country goes by the browser alone.
export function suggestTimeZone(country: string | null | undefined, browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  const inCountry = country ? TIME_ZONES.filter(([, , countries]) => countries.split(" ").includes(country)) : [];
  if (inCountry.length === 1) return inCountry[0][0];
  const candidates = inCountry.length ? inCountry : TIME_ZONES;
  const exact = candidates.find(([, ianaName]) => ianaName === browserZone);
  if (exact) return exact[0];
  const [january, july] = utcOffsets(browserZone);
  const distance = (ianaName: string) => {
    const [zoneJanuary, zoneJuly] = utcOffsets(ianaName);
    return Math.abs(zoneJanuary - january) + Math.abs(zoneJuly - july);
  };
  return candidates
    .map(([windowsName, ianaName]) => ({ windowsName, distance: distance(ianaName) }))
    .reduce((closest, zone) => (zone.distance < closest.distance ? zone : closest)).windowsName;
}
