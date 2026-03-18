# Wireframes (low-fidelity)

## Contributor flow

### 1) Location + capture/upload + caption

```
┌───────────────────────────────────────────┐
│ India Image Collection                    │
│ Home | Contribute | Admin                 │
├───────────────────────────────────────────┤
│ Contributor                               │
│ Status: Online/Offline     Pending: 12    │
│                                           │
│ State     [ Haryana ▼ ]                   │
│ District  [ Rohtak ▼ ]                    │
│ Village   [ ____________ ]                │
│                                           │
│ Photo     [ Choose file / Camera ]        │
│           [ image preview / empty ]       │
│                                           │
│ Short description                          │
│ [ textarea ... ]                          │
│ (Guidance text)                           │
│                                           │
│ [ Save draft ]  [ Submit now ]            │
└───────────────────────────────────────────┘
```

### 2) Draft list (offline-safe)

```
┌───────────────────────────────────────────┐
│ Drafts on this device                     │
│ Location | Caption | Status | Updated |   │
│                                           │
│ Kheri (Rohtak, Haryana)  ...  DRAFT   ... │
│   [Queue] [Delete]                        │
│ Madla (Rohtak, Haryana)  ...  PENDING ... │
│   [Delete]                                │
└───────────────────────────────────────────┘
```

## Admin dashboard

### 1) Coverage + filters

```
┌───────────────────────────────────────────┐
│ Admin                                     │
│                                           │
│ Coverage                Filters           │
│ Approved: 120           State: Haryana    │
│ Pending:  18            District: Rohtak  │
│ Rejected: 10            Status: Pending   │
│                                           │
│                 [ Reset local data ]      │
└───────────────────────────────────────────┘
```

### 2) Review queue + selected item

```
┌─────────────────────────┬─────────────────┐
│ Queue                   │ Review          │
│ (list)                  │ (selected item) │
│  - village, badge       │  [ image ]      │
│  - village, badge       │  Caption text   │
│                         │  [Approve][Reject]
└─────────────────────────┴─────────────────┘
```

