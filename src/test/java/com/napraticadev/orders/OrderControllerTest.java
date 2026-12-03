package com.napraticadev.orders;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class OrderControllerTest {

    private final OrderRepository repository = new OrderRepository();
    private final OrderController controller = new OrderController(repository);

    @Test
    void shouldReturnOnlyOrdersFromAuthenticatedTenant() {
        List<Order> orders = controller.listOrders("tenant-a", 0, 20);
        assertEquals(2, orders.size());
        assertTrue(orders.stream().allMatch(o -> o.tenantId().equals("tenant-a")));
    }

    @Test
    void shouldBlockCrossTenantIdorAccess() {
        assertThrows(ResponseStatusException.class, () ->
                controller.getOrder(3L, "tenant-a")
        );
    }
}
