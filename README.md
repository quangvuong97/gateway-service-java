# Gateway Service

Dịch vụ Gateway được xây dựng bằng Spring Cloud Gateway, đóng vai trò là cổng vào chính cho các yêu cầu đến hệ thống, xử lý định tuyến, xác thực và ủy quyền.

## 🚀 Tính năng chính

- **Định tuyến động** đến các microservice khác nhau
- **Xác thực và ủy quyền** sử dụng OAuth2/OIDC
- **Xử lý DeepLink** cho ứng dụng di động
- **CORS** được cấu hình toàn cục
- **Giám sát** thông qua Spring Boot Actuator và Prometheus
- **Tài liệu API** với Swagger UI
- **Định dạng code** tự động với Spotless

## 🛠 Công nghệ sử dụng

- **Spring Boot 3.3.5**
- **Spring Cloud Gateway**
- **Spring Security OAuth2**
- **SpringDoc OpenAPI**
- **Lombok**
- **Micrometer & Prometheus**
- **Feign Client**

## 📁 Cấu trúc dự án

```
src/main/java/com/getx/gateway/
├── common/                      # Các thành phần dùng chung
│   ├── config/                  # Các lớp cấu hình
│   │   └── GatewayConfig.java   # Cấu hình chung cho Gateway
│   ├── exception/               # Xử lý ngoại lệ toàn cục
│   ├── filter/                  # Các bộ lọc HTTP
│   │   ├── AddUserInfoFilter.java   # Thêm thông tin người dùng vào request
│   │   └── GlobalRequestFilter.java # Bộ lọc xử lý request toàn cục
│   └── security/                # Cấu hình bảo mật
│       ├── AuthContext.java            # Lưu trữ ngữ cảnh xác thực
│       └── CustomReactiveOpaqueTokenIntrospector.java # Tùy chỉnh xác thực token
│
└── deeplink/                   # Xử lý deep link cho ứng dụng di động
    ├── controller/
    │   └── DeeplinkController.java  # Controller xử lý các yêu cầu deep link
    ├── dto/                        # Đối tượng truyền dữ liệu
    ├── enums/                      # Các enum
    │   └── PlatformEnum.java       # Các nền tảng hỗ trợ
    └── model/                      # Các model dữ liệu

src/main/resources/
├── application.yml           # Cấu hình chính
├── application-dev.yml       # Cấu hình môi trường phát triển
├── application-prod.yml      # Cấu hình môi trường production
├── service-routes.yml        # Định nghĩa các route
└── security-config.yml       # Cấu hình bảo mật
```

## 🔧 Cấu hình

### Cấu hình định tuyến

Các route được định nghĩa trong `service-routes.yml` và sử dụng biến môi trường để cấu hình địa chỉ các service:

```yaml
spring:
  cloud:
    gateway:
      routes:
        # Auth Service
        - id: auth-service
          uri: ${AUTH_SERVICE_URL}
          predicates:
            - Path=/auth-service/**
          filters:
            - StripPrefix=1

        # User Service
        - id: user-service
          uri: ${USER_SERVICE_URL}
          predicates:
            - Path=/user-service/**
          filters:
            - StripPrefix=1

        # Các service khác...
```

## 🚀 Khởi chạy

### Yêu cầu

- Java 21+ (Yêu cầu bởi Spring Boot 3.3.5)
- Maven 3.6+

### Chạy ứng dụng

```bash
# Build project
mvn clean package

# Chạy với profile dev
mvn spring-boot:run -Dspring-boot.run.profiles=dev

# Hoặc chạy file jar đã build
java -jar target/gateway-service-1.0.0.jar --spring.profiles.active=dev
```

### Truy cập tài liệu API

- Swagger UI: http://localhost:3000/gateway-service/swagger-ui.html
- API Docs: http://localhost:3000/gateway-service/api-json

## 🛡️ Bảo mật

- Tất cả các yêu cầu phải chứa token JWT hợp lệ
- CORS được cấu hình để bảo vệ chống các cuộc tấn công CSRF
- Tỷ lệ giới hạn (rate limiting) được áp dụng cho các endpoint nhạy cảm

## 📊 Giám sát

Các endpoint giám sát được bật thông qua Spring Boot Actuator:

- Health: `/actuator/health`
- Metrics: `/actuator/metrics`
- Prometheus: `/actuator/prometheus`

## 🤝 Đóng góp

1. Fork repository
2. Tạo nhánh mới (`git checkout -b feature/AmazingFeature`)
3. Commit các thay đổi (`git commit -m 'Add some AmazingFeature'`)
4. Push lên nhánh (`git push origin feature/AmazingFeature`)
5. Mở Pull Request

## 📄 Giấy phép

Dự án này được cấp phép theo giấy phép MIT - xem file [LICENSE](LICENSE) để biết thêm chi tiết.
