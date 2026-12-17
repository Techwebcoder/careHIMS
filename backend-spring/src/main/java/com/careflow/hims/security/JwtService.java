package com.careflow.hims.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

  private final SecretKey signingKey;

  public JwtService(@Value("${app.jwt.secret:}") String configuredSecret) {
    if (configuredSecret != null && configuredSecret.trim().length() >= 32) {
      this.signingKey = Keys.hmacShaKeyFor(configuredSecret.trim().getBytes(StandardCharsets.UTF_8));
    } else {
      byte[] ephemeral = new byte[32];
      new SecureRandom().nextBytes(ephemeral);
      this.signingKey = Keys.hmacShaKeyFor(ephemeral);
    }
  }

  public String generateToken(Long userId, String email, String role) {
    Instant now = Instant.now();
    return Jwts.builder()
        .subject(String.valueOf(userId))
        .claim("email", email)
        .claim("role", role)
        .issuedAt(Date.from(now))
        .expiration(Date.from(now.plusSeconds(60L * 60L * 12L)))
        .signWith(signingKey)
        .compact();
  }

  public Claims parseClaims(String token) {
    return Jwts.parser().verifyWith(signingKey).build().parseSignedClaims(token).getPayload();
  }
}
