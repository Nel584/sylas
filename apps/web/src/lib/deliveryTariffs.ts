export type DeliveryTariffPrices = {
  standard: number | null;
  express: number | null;
  scheduled: number | null;
};

export interface DeliveryTariffDestination {
  id: string;
  name: string;
  locality: string;
  prices: DeliveryTariffPrices;
}

export interface DeliveryTariffCity {
  neighborhoods: DeliveryTariffDestination[];
  communes: DeliveryTariffDestination[];
}

const cotonouNeighborhood = (
  id: string,
  name: string,
  standard: number | null = null,
  express: number | null = null,
  scheduled: number | null = null,
  locality = 'Cotonou',
): DeliveryTariffDestination => ({
  id,
  name,
  locality,
  prices: { standard, express, scheduled },
});

export const deliveryTariffOrigins = ['Cotonou', 'Porto-Novo', 'Abomey-Calavi', 'Parakou'] as const;

export const deliveryTariffsByCity: Record<string, DeliveryTariffCity> = {
  Cotonou: {
    neighborhoods: [
      cotonouNeighborhood('agla', 'Agla', 1500, 2000, 1000),
      cotonouNeighborhood('akpakpa', 'Akpakpa'),
      cotonouNeighborhood('avotrou', 'Avotrou'),
      cotonouNeighborhood('cadjehoun', 'Cadjèhoun', 1000, 1500, 800, 'Même quartier'),
      cotonouNeighborhood('dantokpa', 'Dantokpa'),
      cotonouNeighborhood('donaten', 'Donaten'),
      cotonouNeighborhood('fidjrosse', 'Fidjrossè', 1500, 2000, 1000),
      cotonouNeighborhood('ganhi', 'Ganhi'),
      cotonouNeighborhood('gbegamey', 'Gbégamey', 1500, 2000, 1000),
      cotonouNeighborhood('gbeto', 'Gbêto', 1500, 2000, 1000),
      cotonouNeighborhood('haie-vive', 'Haie Vive', 1500, 2000, 1000),
      cotonouNeighborhood('houeyiho', 'Houéyiho', 1500, 2000, 1000),
      cotonouNeighborhood('menontin', 'Mènontin'),
      cotonouNeighborhood('missebo', 'Missèbo'),
      cotonouNeighborhood('sainte-rita', 'Sainte-Rita'),
      cotonouNeighborhood('tokplegbe', 'Tokplégbé'),
      cotonouNeighborhood('vossa', 'Vossa'),
      cotonouNeighborhood('yenawa', 'Yénawa'),
      cotonouNeighborhood('zogbo', 'Zogbo'),
    ],
    communes: [
      {
        id: 'akassato',
        name: 'Akassato',
        locality: 'Abomey-Calavi',
        prices: { standard: 2000, express: 2500, scheduled: 1500 },
      },
      {
        id: 'abomey-calavi',
        name: 'Abomey-Calavi',
        locality: 'Commune',
        prices: { standard: 2000, express: 2500, scheduled: 1500 },
      },
    ],
  },
  'Porto-Novo': { neighborhoods: [], communes: [] },
  'Abomey-Calavi': { neighborhoods: [], communes: [] },
  Parakou: { neighborhoods: [], communes: [] },
};
