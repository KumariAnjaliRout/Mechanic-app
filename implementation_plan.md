# Add Gender Icons and Current Location Marker

## Goal Description

- Display male/female icons for the user profile and each mechanic based on gender.
- Show the user's current location as a marker on the map.

## Proposed Changes

### Data
- Extend mock mechanic data to include a `gender` field (`'male'` or `'female'`).
- Add a `userGender` state (`'male'` by default) for the profile.

### UI
- Replace the profile placeholder image with an `Ionicons` gender icon next to the profile picture.
- In the mechanic list, replace the avatar image with a gender icon (`Ionicons name={mechanic.gender}`).
- Add a `<Marker>` component inside the `MapView` to display the user's location.

### Styles
- Add `genderIcon` style for consistent size/color.
- Adjust existing `profileImage` and `mechanicImageSmall` styles if necessary.

### Verification
- Run the app and ensure the map shows a pin at the user's location.
- Verify that male/female icons appear correctly for the user and mechanics.
