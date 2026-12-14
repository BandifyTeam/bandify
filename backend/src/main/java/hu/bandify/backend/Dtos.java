package hu.bandify.backend;

/** Kérés/válasz objektumok – a mezőnevek a frontend api.js-éhez igazodnak. */

record RegisterRequest(String email, String password, String accountType, Boolean acceptTerms) {
}

record LoginRequest(String email, String password) {
}

record AuthResponse(String token, UserDto user) {
}

record UserDto(String id, String email, String accountType, String displayName, String avatarUrl) {
}
