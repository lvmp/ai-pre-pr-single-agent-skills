package com.napraticadev.orders;

import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public class OrderRepository {

    private final List<Order> orders = List.of(
            new Order(1L, "tenant-a", "cust-100", new BigDecimal("199.90"), List.of("SKU-01", "SKU-02")),
            new Order(2L, "tenant-a", "cust-101", new BigDecimal("89.50"), List.of("SKU-03")),
            new Order(3L, "tenant-b", "cust-200", new BigDecimal("420.00"), List.of("SKU-04"))
    );

    public List<Order> findPageByTenant(String tenantId, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * safeSize;
        return orders.stream()
                .filter(o -> o.tenantId().equals(tenantId))
                .skip(offset)
                .limit(safeSize)
                .toList();
    }

    public Optional<Order> findByIdAndTenant(Long id, String tenantId) {
        return orders.stream()
                .filter(o -> o.id().equals(id) && o.tenantId().equals(tenantId))
                .findFirst();
    }
}
