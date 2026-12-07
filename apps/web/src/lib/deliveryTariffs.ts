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

const destination = (id: string, name: string, locality: string, standard: number | null = null): DeliveryTariffDestination => ({
  id,
  name,
  locality,
  prices: { standard, express: null, scheduled: null },
});

export const deliveryTariffOrigins = ['Cotonou', 'Abomey-Calavi'] as const;

export const deliveryTariffsByCity: Record<string, DeliveryTariffCity> = {
  Cotonou: {
    neighborhoods: [
      destination('agla', 'Agla', 'Cotonou', 1500),
      destination('cadjehoun', 'Cadjèhoun', 'Cotonou', 1000),
      destination('dantokpa', 'Dantokpa', 'Cotonou'),
      destination('fidjrosse', 'Fidjrossè', 'Cotonou', 1500),
      destination('ganhi', 'Ganhi', 'Cotonou'),
      destination('gbegamey', 'Gbégamey', 'Cotonou', 1500),
      destination('gbeto', 'Gbèto', 'Cotonou', 1500),
      destination('haie-vive', 'Haie Vive', 'Cotonou', 1500),
      destination('houeyiho', 'Houéyiho', 'Cotonou', 1500),
      destination('menontin', 'Mènontin', 'Cotonou'),
      destination('sainte-rita', 'Sainte-Rita', 'Cotonou'),
      destination('zogbo', 'Zogbo', 'Cotonou'),
    ],
    communes: [],
  },
  'Abomey-Calavi': {
    neighborhoods: [
      destination('atrokpodji', 'Atrokpocodji', 'Abomey-Calavi'),
      destination('cocotomey', 'Cocotomey', 'Abomey-Calavi'),
      destination('godomey', 'Godomey', 'Abomey-Calavi'),
      destination('tankpe', 'Tankpè', 'Abomey-Calavi'),
      destination('togoudou', 'Togoudou', 'Abomey-Calavi'),
      destination('tokpa-zoungo', 'Tokpa-Zoungo', 'Abomey-Calavi'),
      destination('zinvie', 'Zinvié', 'Abomey-Calavi'),
      destination('zogbadje', 'Zogbadjè', 'Abomey-Calavi'),
    ],
    communes: [],
  },
};
