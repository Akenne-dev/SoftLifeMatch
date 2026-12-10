export const eventsTypeDefs = /* GraphQL */ `
  "A real-world event from an event provider, or added by staff. SoftLifeMatch does not organise or sell tickets for these."
  type PublicEvent {
    id: ID!
    title: String!
    description: String
    category: ActivityCategory
    imageUrl: String
    startsAt: DateTime!
    endsAt: DateTime
    city: String!
    state: String
    venueName: String
    areaLabel: String
    isFree: Boolean
    priceLabel: String
    eventUrl: String
    ticketUrl: String
    organiserName: String
    "Where the listing came from."
    sourceLabel: String!
    status: String!
    hidden: Boolean!
    "Member plans linked to this event (Go Together). Only plans the viewer is allowed to see."
    plans: [Activity!]!
    planCount: Int!
  }

  type PublicEventConnection {
    nodes: [PublicEvent!]!
    pageInfo: PageInfo!
  }

  type EventCity {
    slug: String!
    name: String!
    state: String
    active: Boolean!
    "How many upcoming events are listed there."
    upcomingCount: Int!
  }

  type EventProviderStatus {
    name: String!
    label: String!
    configured: Boolean!
    help: String!
    lastRunAt: DateTime
    lastOk: Boolean
    lastError: String
    lastUpserted: Int
  }

  type EventSyncStatus {
    providers: [EventProviderStatus!]!
    total: Int!
    hidden: Int!
    addedByStaff: Int!
  }

  input PublicEventFilter {
    city: String
    state: String
    categoryId: ID
    search: String
    from: DateTime
    to: DateTime
    freeOnly: Boolean
  }

  input AdminEventInput {
    title: String!
    description: String
    categoryId: ID
    imageUrl: String
    startsAt: DateTime!
    endsAt: DateTime
    city: String!
    state: String
    venueName: String
    areaLabel: String
    isFree: Boolean
    priceNaira: Int
    eventUrl: String
    ticketUrl: String
    organiserName: String
  }

  type Movie {
    id: ID!
    title: String!
    overview: String
    posterUrl: String
    releaseDate: String
  }

  extend type Query {
    publicEvents(filter: PublicEventFilter, first: Int = 12, after: String): PublicEventConnection!
    publicEvent(id: ID!): PublicEvent
    eventCities: [EventCity!]!
    "Films now in Nigerian cinemas. Empty when no film listing is connected."
    nowShowing: [Movie!]!
    "Staff: every imported event, including hidden ones."
    adminExternalEvents(first: Int = 30, after: String): PublicEventConnection!
    adminEventSyncStatus: EventSyncStatus!
    adminEventCities: [EventCity!]!
  }

  extend type Mutation {
    adminCreateExternalEvent(input: AdminEventInput!): PublicEvent!
    adminSetEventHidden(id: ID!, hidden: Boolean!, reason: String): PublicEvent!
    "everyState: search every active city at once (about 45 searches). Otherwise just today's turn."
    adminRunEventSync(everyState: Boolean): Int!
    adminAddEventCity(name: String!, state: String): EventCity!
    adminSetEventCityActive(slug: String!, active: Boolean!): EventCity!
  }
`;
