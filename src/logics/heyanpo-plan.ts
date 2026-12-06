// The floor plan of heyanpo (https://heyanpo.com), Yu's 2LDK, drawn as lines. From heyanpo's src/data/plan.json, in cm.
export interface PlanRoom { id: string, name: string, d: string, label: [number, number], kind: 'room' | 'wet' | 'store' | 'hall' | 'out' }

export const plan: { w: number, h: number, rooms: PlanRoom[], walls: string, wins: string, doors: string } = {
  w: 566,
  h: 702,
  rooms: [
    {
      id: 'genkan',
      name: 'ENTRY',
      d: 'M248 0 L341 0 L341 80 L248 80Z',
      label: [
        294,
        44,
      ],
      kind: 'hall',
    },
    {
      id: 'hall',
      name: 'HALL',
      d: 'M248 80 L341 80 L341 190 L248 190Z',
      label: [
        294,
        138,
      ],
      kind: 'hall',
    },
    {
      id: 'wic',
      name: 'WIC',
      d: 'M83 0 L152 0 L152 136 L0 136 L0 80 L83 80Z',
      label: [
        112,
        108,
      ],
      kind: 'store',
    },
    {
      id: 'sic',
      name: 'SIC',
      d: 'M159 0 L245 0 L245 60 L159 60Z',
      label: [
        202,
        32,
      ],
      kind: 'store',
    },
    {
      id: 'toilet',
      name: 'WC',
      d: 'M159 66 L245 66 L245 184 L159 184Z',
      label: [
        202,
        92,
      ],
      kind: 'wet',
    },
    {
      id: 'wash',
      name: 'WASH',
      d: 'M344 0 L424 0 L424 222 L344 222Z',
      label: [
        384,
        124,
      ],
      kind: 'wet',
    },
    {
      id: 'tr',
      name: 'TR',
      d: 'M437 0 L540 0 L540 60 L437 60Z',
      label: [
        489,
        32,
      ],
      kind: 'store',
    },
    {
      id: 'bath',
      name: 'BATH',
      d: 'M437 76 L566 76 L566 255 L437 255Z',
      label: [
        501,
        116,
      ],
      kind: 'wet',
    },
    {
      id: 'bedA',
      name: 'BEDROOM',
      d: 'M0 142 L155 142 L155 188 L245 188 L245 410 L0 410Z',
      label: [
        196,
        226,
      ],
      kind: 'room',
    },
    {
      id: 'closet',
      name: 'CLOSET',
      d: 'M3 414 L235 414 L235 470 L3 470Z',
      label: [
        119,
        444,
      ],
      kind: 'store',
    },
    {
      id: 'bedB',
      name: 'STUDY',
      d: 'M0 470 L245 470 L245 702 L0 702Z',
      label: [
        150,
        494,
      ],
      kind: 'room',
    },
    {
      id: 'kitchen',
      name: 'KITCHEN',
      d: 'M341 229 L424 229 L424 258 L566 258 L566 447 L341 447Z',
      label: [
        490,
        338,
      ],
      kind: 'room',
    },
    {
      id: 'living',
      name: 'LIVING',
      d: 'M248 190 L341 190 L341 447 L566 447 L566 702 L245 702 L245 470 L248 470Z',
      label: [
        305,
        640,
      ],
      kind: 'room',
    },
    {
      id: 'balcony',
      name: 'BALCONY',
      d: 'M60 708 L566 708 L566 756 L60 756Z',
      label: [
        455,
        734,
      ],
      kind: 'out',
    },
  ],
  walls: 'M-8 -8H255V0H-8ZM335 -8H452V0H335ZM532 -8H574V0H532ZM-8 702H87V708H-8ZM212 702H298V708H212ZM497 702H574V708H497ZM-8 0H0V219H-8ZM-8 311H0V702H-8ZM566 0H574V702H566ZM0 0H83V80H0ZM424 0H437V84H424ZM424 160H437V255H424ZM540 0H566V60H540ZM0 616H83V702H0ZM215 649H248V702H215ZM530 623H566V702H530ZM504 684H530V702H504ZM0 136H86V142H0ZM143 136H159V142H143ZM152 0H159V142H152ZM155 142H159V188H155ZM159 60H245V66H159ZM155 184H248V188H155ZM216 188H245V228H216ZM245 0H248V10H245ZM245 56H248V85H245ZM245 139H248V232H245ZM245 404H248V410H245ZM0 410H248V414H0ZM235 414H248V470H235ZM241 645H248V649H241ZM248 190H263V194H248ZM335 190H344V194H335ZM341 0H344V83H341ZM341 160H344V303H341ZM344 222H424V229H344ZM437 60H566V76H437ZM437 255H566V258H437Z',
  wins: 'M87 702H212V708H87ZM298 702H497V708H298ZM-8 219H0V311H-8Z',
  doors: 'M335 0L263 0A72 72 0 0 1 335 -72M143 142L86 142A57 57 0 0 0 143 199M248 10L294 10A46 46 0 0 1 248 56M248 85L302 85A54 54 0 0 1 248 139M263 192L333 192A70 70 0 0 1 263 262M437 84L513 84A76 76 0 0 1 437 160M532 0L460 0A72 72 0 0 1 532 -72',
}

/** Floor area of a room outline (M/L/Z only), in m² */
export function roomArea(d: string) {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)
  let a = 0
  for (let i = 0; i < n.length; i += 2) {
    const j = (i + 2) % n.length
    a += n[i] * n[j + 1] - n[j] * n[i + 1]
  }
  return Math.abs(a) / 2 / 1e4
}
