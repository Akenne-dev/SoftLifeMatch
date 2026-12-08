import { graphql } from "../generated";

export const PublicEventCardFields = graphql(`
  fragment PublicEventCardFields on PublicEvent {
    id
    title
    imageUrl
    startsAt
    endsAt
    city
    state
    venueName
    areaLabel
    isFree
    priceLabel
    eventUrl
    ticketUrl
    organiserName
    sourceLabel
    planCount
    category {
      id
      name
      icon
      tone
    }
  }
`);

export const PublicEventsQuery = graphql(`
  query PublicEvents($filter: PublicEventFilter, $after: String) {
    publicEvents(filter: $filter, first: 12, after: $after) {
      nodes {
        ...PublicEventCardFields
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`);

export const EventCitiesQuery = graphql(`
  query EventCities {
    eventCities {
      slug
      name
      state
      active
      upcomingCount
    }
  }
`);

export const PublicEventDetailQuery = graphql(`
  query PublicEventDetail($id: ID!) {
    publicEvent(id: $id) {
      ...PublicEventCardFields
      description
      status
      hidden
      plans {
        ...ActivityCardFields
      }
    }
  }
`);

export const SetActivityImageMutation = graphql(`
  mutation SetActivityImage($activityId: ID!, $uploadToken: String!) {
    setActivityImage(activityId: $activityId, uploadToken: $uploadToken) {
      id
      imageUrl
    }
  }
`);

export const RemoveActivityImageMutation = graphql(`
  mutation RemoveActivityImage($activityId: ID!) {
    removeActivityImage(activityId: $activityId) {
      id
      imageUrl
    }
  }
`);

export const AdminEventsPageQuery = graphql(`
  query AdminEventsPage($after: String) {
    me {
      id
      role
    }
    adminEventSyncStatus {
      total
      hidden
      addedByStaff
      providers {
        name
        label
        configured
        help
        lastRunAt
        lastOk
        lastError
        lastUpserted
      }
    }
    adminEventCities {
      slug
      name
      state
      active
    }
    adminExternalEvents(first: 30, after: $after) {
      nodes {
        ...PublicEventCardFields
        hidden
        status
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
    activityCategories {
      id
      name
    }
  }
`);

export const AdminCreateExternalEventMutation = graphql(`
  mutation AdminCreateExternalEvent($input: AdminEventInput!) {
    adminCreateExternalEvent(input: $input) {
      id
    }
  }
`);

export const AdminSetEventHiddenMutation = graphql(`
  mutation AdminSetEventHidden($id: ID!, $hidden: Boolean!, $reason: String) {
    adminSetEventHidden(id: $id, hidden: $hidden, reason: $reason) {
      id
      hidden
    }
  }
`);

export const AdminRunEventSyncMutation = graphql(`
  mutation AdminRunEventSync($everyState: Boolean) {
    adminRunEventSync(everyState: $everyState)
  }
`);

export const AdminAddEventCityMutation = graphql(`
  mutation AdminAddEventCity($name: String!, $state: String) {
    adminAddEventCity(name: $name, state: $state) {
      slug
    }
  }
`);

export const AdminSetEventCityActiveMutation = graphql(`
  mutation AdminSetEventCityActive($slug: String!, $active: Boolean!) {
    adminSetEventCityActive(slug: $slug, active: $active) {
      slug
      active
    }
  }
`);
