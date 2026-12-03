package com.napraticadev.orders;

import java.math.BigDecimal;
import java.util.List;

public record Order(
        Long id,
        String tenantId,
        String customerId,
        BigDecimal total,
        List<String> items
) {}
