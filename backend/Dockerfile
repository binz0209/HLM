# Multi-stage Dockerfile for ASP.NET Core 8.0 Web API on Render
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy project file first for layer caching
COPY MaiVangDaNang.Api.csproj ./
RUN dotnet restore MaiVangDaNang.Api.csproj

# Copy remaining source files (excluding tests/bin/obj via .dockerignore)
COPY . ./
RUN dotnet publish MaiVangDaNang.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish ./

# Render injects PORT at runtime; default to 8080 for local container runs
ENV PORT=8080
EXPOSE 8080

ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://0.0.0.0:${PORT:-8080} exec dotnet MaiVangDaNang.Api.dll"]
