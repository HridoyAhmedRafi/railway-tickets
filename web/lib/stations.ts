export type Station = {
  code: string
  name: string
}

/** Stations offered by the MVP search form. */
const stations: Station[] = [
  { code: "DHK", name: "Dhaka" },
  { code: "CML", name: "Cumilla" },
  { code: "CTG", name: "Chattogram" },
  { code: "SYL", name: "Sylhet" },
  { code: "CXB", name: "Cox's Bazar" },
  { code: "KHL", name: "Khulna" },
  { code: "RJSH", name: "Rajshahi" },
  { code: "BGU", name: "Bogura" },
  { code: "MYM", name: "Mymensingh" },
  { code: "RNG", name: "Rangpur" },
  { code: "JSR", name: "Jashore" },
  { code: "JMP", name: "Jamalpur" },
]

function stationByCode(code: string | null | undefined): Station | undefined {
  if (!code) return undefined

  const normalized = code.trim().toUpperCase()

  return stations.find((station) => station.code === normalized)
}

export { stationByCode, stations }
