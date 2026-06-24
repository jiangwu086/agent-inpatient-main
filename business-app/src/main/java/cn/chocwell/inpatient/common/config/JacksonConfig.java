package cn.chocwell.inpatient.common.config;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.databind.JsonSerializer;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.SerializerProvider;
import com.fasterxml.jackson.databind.module.SimpleModule;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.IOException;

@Configuration
public class JacksonConfig {

    @Bean
    public Jackson2ObjectMapperBuilderCustomizer jacksonCustomizer() {
        // Long 序列化为 String，避免前端 JS Number 精度丢失（Number.MAX_SAFE_INTEGER = 2^53-1）。
        // 雪花 id（19 位）一律超出 JS 安全整数范围，必须当字符串传给前端。
        SimpleModule longAsString = new SimpleModule();
        longAsString.addSerializer(Long.class, new JsonSerializer<Long>() {
            @Override public void serialize(Long v, JsonGenerator gen, SerializerProvider sp) throws IOException {
                if (v == null) gen.writeNull();
                else gen.writeString(v.toString());
            }
        });
        longAsString.addSerializer(Long.TYPE, new JsonSerializer<Long>() {
            @Override public void serialize(Long v, JsonGenerator gen, SerializerProvider sp) throws IOException {
                gen.writeString(String.valueOf(v));
            }
        });

        return builder -> builder
                .modules(new JavaTimeModule(), longAsString)
                .featuresToDisable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
                .serializationInclusion(JsonInclude.Include.ALWAYS);
    }
}
